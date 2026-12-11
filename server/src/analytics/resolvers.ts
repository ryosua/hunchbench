import {
  Prisma,
  type AnalyticsConnection,
  type AnalyticsEvidence,
  type DashboardWidget,
  type Evidence,
} from '../generated/prisma/client.js'
import { invalidInputError, messageOf, notFoundError, userError } from '../errors.js'
import { prisma } from '../db.js'
import { providerFor, providers, isProviderKey } from './registry.js'
import { encryptSecret, serverKey } from './secrets.js'
import {
  configOf,
  evidenceResult,
  runAdHocQuery,
  testConnection,
  widgetData,
  type EvidenceInput,
  type EvidenceResult,
} from './service.js'
import type { AnalyticsQuery, WidgetType } from './types.js'
import { errorKindOf } from './sourceErrors.js'
import { combineVerdicts } from './verdicts.js'
import { parseIsoDate, parseQuery, parseRule, storedQuery, storedRule } from './validation.js'

const WIDGET_TYPES: WidgetType[] = [
  'statGroup',
  'timeSeries',
  'topList',
  'activeTests',
  'keyMetrics',
]
const CANVAS_WIDGET_TYPES: WidgetType[] = ['activeTests', 'keyMetrics']
const RANGE_DAYS = [7, 28, 90]

const dateInput = (value: string, field: string) => {
  try {
    return parseIsoDate(value, field)
  } catch (error) {
    throw invalidInputError(messageOf(error))
  }
}

const isoDay = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null)

type ConfigEntry = { key: string; value: string }

type ConnectionInput = {
  provider: string
  name: string
  config: ConfigEntry[]
  secret?: string | null
}

type QueryInput = {
  metrics: string[]
  dimension?: string | null
  filters?: { field: string; operator: string; values: string[] }[] | null
  limit?: number | null
}

type WidgetInput = {
  type: string
  title: string
  width: number
  connectionId?: string | null
  query?: QueryInput | null
  flagAnomalies?: boolean | null
}

type EvidenceGraphInput = {
  title: string
  connectionId: string
  query: QueryInput
  startDate: string
  endDate?: string | null
  rule?: Record<string, unknown> | null
  externalUrl?: string | null
}

const toQuery = (input: QueryInput): AnalyticsQuery => {
  try {
    return parseQuery({
      metrics: input.metrics,
      dimension: input.dimension || null,
      filters: (input.filters ?? []).filter((filter) => filter.field && filter.values.length),
      limit: input.limit ?? null,
    })
  } catch (error) {
    throw invalidInputError(messageOf(error))
  }
}

const configFrom = (provider: string, entries: ConfigEntry[]) => {
  const definition = providerFor(provider)
  const config = Object.fromEntries(
    definition.configFields.flatMap((field) => {
      const value = entries.find((entry) => entry.key === field.key)?.value.trim() ?? ''
      if (field.required && !value) throw userError(`${field.label} is required`)
      return value ? [[field.key, value]] : []
    })
  )
  return config
}

const checkConnectionInput = (input: ConnectionInput) => {
  if (!isProviderKey(input.provider))
    throw invalidInputError(`Unknown provider "${input.provider}"`)
  if (!input.name.trim()) throw userError('Name is required')
}

const checkFields = (check: Awaited<ReturnType<typeof testConnection>>) => ({
  lastCheckedAt: new Date(),
  lastError: check.ok ? null : check.message,
  lastErrorKind: check.error?.kind ?? null,
})

const findConnection = async (id: string) => {
  const connection = await prisma.analyticsConnection.findUnique({ where: { id } })
  if (!connection) throw notFoundError(`No data source with id ${id}`)
  return connection
}

const ideaIdOfTestCard = async (testCardId: string) => {
  const card = await prisma.testCard.findUnique({
    where: { id: testCardId },
    select: {
      assumption: {
        select: { canvasSection: { select: { canvas: { select: { ideaId: true } } } } },
      },
    },
  })
  if (!card) throw notFoundError(`No test card with id ${testCardId}`)
  return card.assumption.canvasSection.canvas.ideaId
}

const ensureDashboard = (ideaId: string) =>
  prisma.dashboard.upsert({ where: { ideaId }, update: {}, create: { ideaId } })

const nextWidgetPosition = async (dashboardId: string) =>
  ((await prisma.dashboardWidget.aggregate({ where: { dashboardId }, _max: { position: true } }))
    ._max.position ?? -1) + 1

const widgetFields = (input: WidgetInput, ideaConnections: AnalyticsConnection[]) => {
  if (!WIDGET_TYPES.includes(input.type as WidgetType)) {
    throw invalidInputError(`Widget type must be one of ${WIDGET_TYPES.join(', ')}`)
  }
  if (!input.title.trim()) throw userError('Title is required')
  const width = input.width <= 6 ? 6 : 12
  if (CANVAS_WIDGET_TYPES.includes(input.type as WidgetType)) {
    return {
      type: input.type,
      title: input.title.trim(),
      width,
      connectionId: null,
      query: undefined,
    }
  }
  if (!input.connectionId) throw userError('Choose a data source for this widget')
  if (!ideaConnections.some((connection) => connection.id === input.connectionId)) {
    throw userError('That data source belongs to another idea')
  }
  if (!input.query) throw userError('Choose at least one metric')
  const query = toQuery(input.query)
  if (input.type === 'topList' && !query.dimension) throw userError('A top list needs a dimension')
  return {
    type: input.type,
    title: input.title.trim(),
    width,
    connectionId: input.connectionId,
    query: query as Prisma.InputJsonValue,
    options: { flagAnomalies: Boolean(input.flagAnomalies) } as Prisma.InputJsonValue,
  }
}

const evidenceDataFrom = async (testCardId: string, input: EvidenceGraphInput) => {
  if (!input.title.trim()) throw userError('Title is required')
  const connection = await findConnection(input.connectionId)
  if (connection.ideaId !== (await ideaIdOfTestCard(testCardId))) {
    throw userError('That data source belongs to another idea')
  }
  const startDate = dateInput(input.startDate, 'startDate')
  const endDate = input.endDate ? dateInput(input.endDate, 'endDate') : null
  if (endDate && endDate < startDate)
    throw userError('Pick an end date on or after the start date.')
  const query = toQuery(input.query)
  let rule
  try {
    rule = parseRule(input.rule ?? null)
  } catch (error) {
    throw invalidInputError(messageOf(error))
  }
  if (
    (rule?.kind === 'shareOf' || rule?.kind === 'topRank' || rule?.kind === 'beats') &&
    !query.dimension
  ) {
    throw userError(`The ${rule.kind} rule needs a dimension to compare keys`)
  }
  return {
    connection,
    title: input.title.trim(),
    evidence: { query, startDate, endDate, rule } satisfies EvidenceInput,
    externalUrl: input.externalUrl?.trim() || null,
  }
}

type EvidenceRow = Evidence & {
  analytics: (AnalyticsEvidence & { connection: AnalyticsConnection }) | null
  testCard: { dueDate: Date | null; status: string }
}

const evidenceInclude = {
  analytics: { include: { connection: true } },
  testCard: { select: { dueDate: true, status: true } },
} as const

const resultFor = async (
  evidence: EvidenceRow,
  refresh = false
): Promise<EvidenceResult & { evidenceId: string }> => {
  if (!evidence.analytics) {
    throw invalidInputError('Only analytics evidence has results')
  }
  const { analytics } = evidence
  const result = await evidenceResult(
    analytics.connection,
    {
      query: storedQuery(analytics.query),
      startDate: isoDay(analytics.startDate) ?? '',
      endDate: isoDay(analytics.endDate),
      rule: storedRule(analytics.rule),
    },
    isoDay(evidence.testCard.dueDate),
    refresh
  )
  return { ...result, evidenceId: evidence.id }
}

const evidenceForCanvas = (canvasId: string, where: Prisma.EvidenceWhereInput = {}) =>
  prisma.evidence.findMany({
    where: { ...where, testCard: { assumption: { canvasSection: { canvasId } } } },
    include: evidenceInclude,
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  })

const groupByCard = <T extends { testCardId: string }>(items: T[]) =>
  items.reduce((groups, item) => {
    groups.set(item.testCardId, [...(groups.get(item.testCardId) ?? []), item])
    return groups
  }, new Map<string, T[]>())

const verdictsFor = async (items: EvidenceRow[], refresh = false) => {
  const results = await Promise.all(
    items.filter((item) => item.analytics).map((item) => resultFor(item, refresh))
  )
  return results
}

export const analyticsResolvers = {
  Query: {
    analyticsProviders: () => providers,
    analyticsConnections: (_: unknown, { ideaId }: { ideaId: string }) =>
      prisma.analyticsConnection.findMany({ where: { ideaId }, orderBy: { createdAt: 'asc' } }),
    dashboard: (_: unknown, { ideaId }: { ideaId: string }) => ensureDashboard(ideaId),
    widgetData: async (
      _: unknown,
      { widgetId, rangeDays, refresh }: { widgetId: string; rangeDays: number; refresh?: boolean }
    ) => {
      const widget = await prisma.dashboardWidget.findUnique({
        where: { id: widgetId },
        include: { connection: true },
      })
      if (!widget) throw notFoundError(`No widget with id ${widgetId}`)
      if (!widget.connection) throw userError('This widget has no data source')
      const days = RANGE_DAYS.includes(rangeDays) ? rangeDays : 28
      const data = await widgetData(
        widget.connection,
        {
          type: widget.type,
          query: storedQuery(widget.query),
          flagAnomalies: Boolean(
            (widget.options as { flagAnomalies?: boolean } | null)?.flagAnomalies
          ),
        },
        days,
        Boolean(refresh)
      )
      return {
        ...data,
        widgetId,
        range: data.range?.current ?? null,
        previousRange: data.range?.previous ?? null,
      }
    },
    evidence: (_: unknown, { testCardId }: { testCardId: string }) =>
      prisma.evidence.findMany({
        where: { testCardId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      }),
    evidenceResult: async (
      _: unknown,
      { evidenceId, refresh }: { evidenceId: string; refresh?: boolean }
    ) => {
      const evidence = await prisma.evidence.findUnique({
        where: { id: evidenceId },
        include: evidenceInclude,
      })
      if (!evidence) throw notFoundError(`No evidence with id ${evidenceId}`)
      return resultFor(evidence, Boolean(refresh))
    },
    previewAnalyticsEvidence: async (
      _: unknown,
      { testCardId, input }: { testCardId: string; input: EvidenceGraphInput }
    ) => {
      const { connection, evidence } = await evidenceDataFrom(testCardId, input)
      const card = await prisma.testCard.findUnique({ where: { id: testCardId } })
      const result = await evidenceResult(
        connection,
        evidence,
        isoDay(card?.dueDate ?? null),
        false
      )
      return { ...result, evidenceId: null }
    },
    evidenceSummaries: async (_: unknown, { canvasId }: { canvasId: string }) => {
      const items = await evidenceForCanvas(canvasId)
      return Promise.all(
        [...groupByCard(items)].map(async ([testCardId, cardItems]) => {
          const testing = cardItems[0].testCard.status === 'testing'
          const results = testing ? await verdictsFor(cardItems) : []
          return {
            testCardId,
            count: cardItems.length,
            verdict: combineVerdicts(results.map((result) => result.verdict)),
          }
        })
      )
    },
    activeTests: async (
      _: unknown,
      { canvasId, refresh }: { canvasId: string; refresh?: boolean }
    ) => {
      const cards = await prisma.testCard.findMany({
        where: { status: 'testing', assumption: { canvasSection: { canvasId } } },
        orderBy: [{ dueDate: 'asc' }, { position: 'asc' }],
      })
      const grouped = groupByCard(
        await evidenceForCanvas(canvasId, { testCard: { status: 'testing' } })
      )
      return Promise.all(
        cards.map(async (testCard) => {
          const items = grouped.get(testCard.id) ?? []
          const results = await verdictsFor(items, Boolean(refresh))
          const lead = results.find((result) => result.verdict !== null) ?? results[0]
          return {
            testCard,
            evidenceCount: items.length,
            verdict: combineVerdicts(results.map((result) => result.verdict)),
            headline: lead?.headline ?? null,
            progress: lead?.progress ?? null,
            providers: [
              ...new Set(
                items.flatMap((item) =>
                  item.analytics ? [providerFor(item.analytics.connection.provider).label] : []
                )
              ),
            ],
          }
        })
      )
    },
    runAnalyticsQuery: async (
      _: unknown,
      {
        connectionId,
        query,
        startDate,
        endDate,
      }: { connectionId: string; query: QueryInput; startDate: string; endDate: string }
    ) => {
      const connection = await findConnection(connectionId)
      const result = await runAdHocQuery(
        connection,
        toQuery(query),
        {
          startDate: dateInput(startDate, 'startDate'),
          endDate: dateInput(endDate, 'endDate'),
        },
        false
      )
      return {
        columns: result.columns,
        rows: result.rows,
        series: result.series.map((series, index) => ({
          ...result.columns[index],
          ...series,
          daily: series.daily.map((point) => ({ ...point, mean: null, anomaly: false })),
        })),
      }
    },
  },

  Mutation: {
    createAnalyticsConnection: async (
      _: unknown,
      { ideaId, input }: { ideaId: string; input: ConnectionInput }
    ) => {
      checkConnectionInput(input)
      const provider = providerFor(input.provider)
      if (provider.secretField?.required && !input.secret?.trim()) {
        throw userError(`${provider.secretField.label} is required`)
      }
      const connection = await prisma.analyticsConnection.create({
        data: {
          ideaId,
          provider: input.provider,
          name: input.name.trim(),
          config: configFrom(input.provider, input.config),
          secret: input.secret?.trim() ? encryptSecret(input.secret.trim(), serverKey()) : null,
        },
      })
      const check = await testConnection(connection)
      return prisma.analyticsConnection.update({
        where: { id: connection.id },
        data: checkFields(check),
      })
    },
    updateAnalyticsConnection: async (
      _: unknown,
      { id, input }: { id: string; input: ConnectionInput }
    ) => {
      checkConnectionInput(input)
      const existing = await findConnection(id)
      if (existing.provider !== input.provider)
        throw invalidInputError('The provider of a data source cannot change')
      const updated = await prisma.analyticsConnection.update({
        where: { id },
        data: {
          name: input.name.trim(),
          config: configFrom(input.provider, input.config),
          ...(input.secret?.trim()
            ? { secret: encryptSecret(input.secret.trim(), serverKey()) }
            : {}),
        },
      })
      const check = await testConnection(updated)
      return prisma.analyticsConnection.update({
        where: { id },
        data: checkFields(check),
      })
    },
    deleteAnalyticsConnection: async (_: unknown, { id }: { id: string }) => {
      const evidenceCount = await prisma.analyticsEvidence.count({ where: { connectionId: id } })
      if (evidenceCount > 0) {
        throw userError(
          `${evidenceCount} piece${evidenceCount === 1 ? '' : 's'} of evidence still use this data source. Remove ${evidenceCount === 1 ? 'it' : 'them'} first.`
        )
      }
      return prisma.analyticsConnection.delete({ where: { id } })
    },
    testAnalyticsConnection: async (_: unknown, { id }: { id: string }) => {
      const connection = await findConnection(id)
      const check = await testConnection(connection)
      await prisma.analyticsConnection.update({
        where: { id },
        data: checkFields(check),
      })
      return { ok: check.ok, message: check.message, errorKind: check.error?.kind ?? null }
    },
    testAnalyticsConnectionSettings: async (
      _: unknown,
      { id, input }: { ideaId: string; id?: string | null; input: ConnectionInput }
    ) => {
      checkConnectionInput(input)
      const existing = id ? await findConnection(id) : null
      const secret = input.secret?.trim()
        ? encryptSecret(input.secret.trim(), serverKey())
        : (existing?.secret ?? null)
      const check = await testConnection({
        provider: input.provider,
        config: configFrom(input.provider, input.config),
        secret,
      })
      return { ok: check.ok, message: check.message, errorKind: check.error?.kind ?? null }
    },

    addDashboardWidget: async (
      _: unknown,
      { ideaId, input }: { ideaId: string; input: WidgetInput }
    ) => {
      const dashboard = await ensureDashboard(ideaId)
      const connections = await prisma.analyticsConnection.findMany({ where: { ideaId } })
      return prisma.dashboardWidget.create({
        data: {
          ...widgetFields(input, connections),
          dashboardId: dashboard.id,
          position: await nextWidgetPosition(dashboard.id),
        },
      })
    },
    updateDashboardWidget: async (
      _: unknown,
      { id, input }: { id: string; input: WidgetInput }
    ) => {
      const widget = await prisma.dashboardWidget.findUnique({
        where: { id },
        include: { dashboard: true },
      })
      if (!widget) throw notFoundError(`No widget with id ${id}`)
      const connections = await prisma.analyticsConnection.findMany({
        where: { ideaId: widget.dashboard.ideaId },
      })
      return prisma.dashboardWidget.update({
        where: { id },
        data: widgetFields(input, connections),
      })
    },
    removeDashboardWidget: (_: unknown, { id }: { id: string }) =>
      prisma.dashboardWidget.delete({ where: { id } }),
    reorderDashboardWidgets: async (
      _: unknown,
      { ideaId, widgetIds }: { ideaId: string; widgetIds: string[] }
    ) => {
      const dashboard = await ensureDashboard(ideaId)
      const existing = await prisma.dashboardWidget.findMany({
        where: { dashboardId: dashboard.id },
      })
      const ids = new Set(existing.map((widget) => widget.id))
      if (widgetIds.length !== ids.size || !widgetIds.every((id) => ids.has(id))) {
        throw invalidInputError('widgetIds must list every widget on the dashboard exactly once')
      }
      await prisma.$transaction(
        widgetIds.map((id, position) =>
          prisma.dashboardWidget.update({ where: { id }, data: { position } })
        )
      )
      return dashboard
    },
    setDashboardRange: async (
      _: unknown,
      { ideaId, rangeDays }: { ideaId: string; rangeDays: number }
    ) => {
      if (!RANGE_DAYS.includes(rangeDays)) throw invalidInputError('rangeDays must be 7, 28 or 90')
      await ensureDashboard(ideaId)
      return prisma.dashboard.update({ where: { ideaId }, data: { rangeDays } })
    },
    addPresetWidgets: async (
      _: unknown,
      { ideaId, connectionId }: { ideaId: string; connectionId?: string | null }
    ) => {
      const dashboard = await ensureDashboard(ideaId)
      const connections = await prisma.analyticsConnection.findMany({
        where: { ideaId, ...(connectionId ? { id: connectionId } : {}) },
        orderBy: { createdAt: 'asc' },
      })
      const existing = await prisma.dashboardWidget.findMany({
        where: { dashboardId: dashboard.id },
      })
      const start = await nextWidgetPosition(dashboard.id)
      const hasActiveTests = existing.some((widget) => widget.type === 'activeTests')
      const hasKeyMetrics = existing.some((widget) => widget.type === 'keyMetrics')
      const widgets: Prisma.DashboardWidgetCreateManyInput[] = [
        ...(hasKeyMetrics || connectionId
          ? []
          : [{ dashboardId: dashboard.id, type: 'keyMetrics', title: 'Key metrics', width: 12 }]),
        ...(hasActiveTests || connectionId
          ? []
          : [{ dashboardId: dashboard.id, type: 'activeTests', title: 'Active tests', width: 12 }]),
        ...connections.flatMap((connection) =>
          providerFor(connection.provider).presets.map((preset) => ({
            dashboardId: dashboard.id,
            type: preset.type,
            title: preset.title,
            width: preset.width,
            connectionId: connection.id,
            query: preset.query as Prisma.InputJsonValue,
            options: { flagAnomalies: preset.flagAnomalies },
          }))
        ),
      ].map((widget, index) => ({ ...widget, position: start + index }))
      await prisma.dashboardWidget.createMany({ data: widgets })
      return dashboard
    },

    createAnalyticsEvidence: async (
      _: unknown,
      { testCardId, input }: { testCardId: string; input: EvidenceGraphInput }
    ) => {
      const { connection, title, evidence, externalUrl } = await evidenceDataFrom(testCardId, input)
      const position =
        ((await prisma.evidence.aggregate({ where: { testCardId }, _max: { position: true } }))._max
          .position ?? -1) + 1
      return prisma.evidence.create({
        data: {
          testCardId,
          type: 'analytics',
          title,
          position,
          analytics: {
            create: {
              connectionId: connection.id,
              query: evidence.query as Prisma.InputJsonValue,
              startDate: new Date(evidence.startDate),
              endDate: evidence.endDate ? new Date(evidence.endDate) : null,
              rule: (evidence.rule ?? undefined) as Prisma.InputJsonValue | undefined,
              externalUrl,
            },
          },
        },
      })
    },
    updateAnalyticsEvidence: async (
      _: unknown,
      { id, input }: { id: string; input: EvidenceGraphInput }
    ) => {
      const existing = await prisma.evidence.findUnique({ where: { id } })
      if (!existing) throw notFoundError(`No evidence with id ${id}`)
      const { connection, title, evidence, externalUrl } = await evidenceDataFrom(
        existing.testCardId,
        input
      )
      const analytics = {
        connectionId: connection.id,
        query: evidence.query as Prisma.InputJsonValue,
        startDate: new Date(evidence.startDate),
        endDate: evidence.endDate ? new Date(evidence.endDate) : null,
        rule: evidence.rule ? (evidence.rule as Prisma.InputJsonValue) : Prisma.DbNull,
        externalUrl,
      }
      return prisma.evidence.update({
        where: { id },
        data: {
          title,
          analytics: { upsert: { create: analytics, update: analytics } },
        },
      })
    },
    deleteEvidence: (_: unknown, { id }: { id: string }) =>
      prisma.evidence.delete({ where: { id } }),
    reorderEvidence: async (
      _: unknown,
      { testCardId, evidenceIds }: { testCardId: string; evidenceIds: string[] }
    ) => {
      await prisma.$transaction(
        evidenceIds.map((id, position) =>
          prisma.evidence.update({ where: { id, testCardId }, data: { position } })
        )
      )
      return prisma.evidence.findMany({ where: { testCardId }, orderBy: { position: 'asc' } })
    },
  },

  AnalyticsProviderInfo: {
    setupHint: (provider: { setupHint: () => Promise<string | null> }) => provider.setupHint(),
    metrics: (provider: { metrics: { value: string; label: string; format?: string }[] }) =>
      provider.metrics.map((option) => ({ ...option, format: option.format ?? 'count' })),
    dimensions: (provider: { dimensions: { value: string; label: string }[] }) =>
      provider.dimensions.map((option) => ({ ...option, format: 'count' })),
    filterFields: (provider: { filterFields: { value: string; label: string }[] }) =>
      provider.filterFields.map((option) => ({ ...option, format: 'count' })),
  },

  AnalyticsConnection: {
    providerLabel: (connection: AnalyticsConnection) => providerFor(connection.provider).label,
    description: (connection: AnalyticsConnection) =>
      providerFor(connection.provider).describe(configOf(connection)),
    config: (connection: AnalyticsConnection) =>
      Object.entries(configOf(connection)).map(([key, value]) => ({ key, value })),
    hasSecret: (connection: AnalyticsConnection) => Boolean(connection.secret),
    lastErrorKind: (connection: AnalyticsConnection) =>
      connection.lastError ? (connection.lastErrorKind ?? errorKindOf(connection.lastError)) : null,
    lastCheckedAt: (connection: AnalyticsConnection) =>
      connection.lastCheckedAt?.toISOString() ?? null,
    createdAt: (connection: AnalyticsConnection) => connection.createdAt.toISOString(),
    widgetCount: (connection: AnalyticsConnection) =>
      prisma.dashboardWidget.count({ where: { connectionId: connection.id } }),
    evidenceCount: (connection: AnalyticsConnection) =>
      prisma.analyticsEvidence.count({ where: { connectionId: connection.id } }),
  },

  AnalyticsQuery: {
    filters: (query: AnalyticsQuery) => query.filters ?? [],
  },

  Dashboard: {
    widgets: (dashboard: { id: string }) =>
      prisma.dashboardWidget.findMany({
        where: { dashboardId: dashboard.id },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      }),
  },

  DashboardWidget: {
    connection: (widget: DashboardWidget) =>
      widget.connectionId
        ? prisma.analyticsConnection.findUnique({ where: { id: widget.connectionId } })
        : null,
    query: (widget: DashboardWidget) => (widget.query ? storedQuery(widget.query) : null),
    flagAnomalies: (widget: DashboardWidget) =>
      Boolean((widget.options as { flagAnomalies?: boolean } | null)?.flagAnomalies),
  },

  Evidence: {
    createdAt: (evidence: Evidence) => evidence.createdAt.toISOString(),
    analytics: (evidence: Evidence) =>
      prisma.analyticsEvidence.findUnique({ where: { evidenceId: evidence.id } }),
  },

  AnalyticsEvidence: {
    connection: (analytics: AnalyticsEvidence) =>
      prisma.analyticsConnection.findUnique({ where: { id: analytics.connectionId } }),
    query: (analytics: AnalyticsEvidence) => storedQuery(analytics.query),
    startDate: (analytics: AnalyticsEvidence) => isoDay(analytics.startDate),
    endDate: (analytics: AnalyticsEvidence) => isoDay(analytics.endDate),
    rule: (analytics: AnalyticsEvidence) => storedRule(analytics.rule),
  },
}
