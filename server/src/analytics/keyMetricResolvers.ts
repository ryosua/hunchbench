import type { AnalyticsConnection, AssumptionMetric, Prisma } from '../generated/prisma/client.js'
import { GraphQLError } from 'graphql'
import { prisma } from '../db.js'
import { KEY_METRICS_SECTION } from './keyMetrics.js'
import { providerFor } from './registry.js'
import { keyMetricValue } from './service.js'
import { keyMetricSchema, parseQuery, storedKeyMetric, storedQuery } from './validation.js'

type QueryInput = {
  metrics: string[]
  dimension?: string | null
  filters?: { field: string; operator: string; values: string[] }[] | null
  limit?: number | null
}

type AssumptionMetricInput = {
  connectionId: string
  query: QueryInput
  aggregation: string
  rangeDays?: number | null
}

const DEFAULT_RANGE_DAYS = 28

const userError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

const findAssumption = async (id: string) => {
  const assumption = await prisma.assumption.findUnique({
    where: { id },
    include: {
      canvasSection: { select: { name: true, canvas: { select: { ideaId: true } } } },
    },
  })
  if (!assumption) throw userError(`No assumption with id ${id}`)
  return assumption
}

const keyMetricQuery = (input: QueryInput) => {
  const metrics = input.metrics.map((metric) => metric.trim()).filter(Boolean)
  if (metrics.length !== 1) throw userError('Choose exactly one metric for a key metric')
  try {
    return parseQuery({
      metrics,
      dimension: null,
      filters: (input.filters ?? []).filter((filter) => filter.field && filter.values.length),
      limit: null,
    })
  } catch (error) {
    throw userError(error instanceof Error ? error.message : String(error))
  }
}

const keyMetricOptions = (input: AssumptionMetricInput) => {
  const parsed = keyMetricSchema.safeParse({
    aggregation: input.aggregation,
    rangeDays: input.rangeDays ?? DEFAULT_RANGE_DAYS,
  })
  if (!parsed.success) {
    throw userError('aggregation must be total or latest, and rangeDays between 1 and 365')
  }
  return parsed.data
}

type MetricWithConnection = AssumptionMetric & { connection: AnalyticsConnection }

const valueFor = async (metric: MetricWithConnection, refresh: boolean) => {
  const settings = {
    query: storedQuery(metric.query),
    ...storedKeyMetric(metric),
  }
  const value = await keyMetricValue(metric.connection, settings, refresh)
  return { ...value, ...settings, assumptionId: metric.assumptionId }
}

export const keyMetricResolvers = {
  Query: {
    keyMetricValue: async (
      _: unknown,
      { assumptionId, refresh }: { assumptionId: string; refresh?: boolean }
    ) => {
      const metric = await prisma.assumptionMetric.findUnique({
        where: { assumptionId },
        include: { connection: true },
      })
      if (!metric) throw userError('This assumption is not tied to a live metric')
      return valueFor(metric, Boolean(refresh))
    },
    keyMetrics: async (
      _: unknown,
      { canvasId, refresh }: { canvasId: string; refresh?: boolean }
    ) => {
      const assumptions = await prisma.assumption.findMany({
        where: { canvasSection: { canvasId, name: KEY_METRICS_SECTION } },
        include: { metric: { include: { connection: true } } },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
      return Promise.all(
        assumptions.map(async (assumption) => ({
          assumption,
          provider: assumption.metric?.connection.provider ?? null,
          providerLabel: assumption.metric
            ? providerFor(assumption.metric.connection.provider).label
            : null,
          value: assumption.metric ? await valueFor(assumption.metric, Boolean(refresh)) : null,
        }))
      )
    },
  },

  Mutation: {
    setAssumptionMetric: async (
      _: unknown,
      { assumptionId, input }: { assumptionId: string; input: AssumptionMetricInput }
    ) => {
      const assumption = await findAssumption(assumptionId)
      if (assumption.canvasSection.name !== KEY_METRICS_SECTION) {
        throw userError('Only assumptions in Key Metrics can be tied to a live metric')
      }
      const connection = await prisma.analyticsConnection.findUnique({
        where: { id: input.connectionId },
      })
      if (!connection) throw userError(`No data source with id ${input.connectionId}`)
      if (connection.ideaId !== assumption.canvasSection.canvas.ideaId) {
        throw userError('That data source belongs to another idea')
      }
      const data = {
        connectionId: connection.id,
        query: keyMetricQuery(input.query) as Prisma.InputJsonValue,
        ...keyMetricOptions(input),
      }
      await prisma.assumptionMetric.upsert({
        where: { assumptionId },
        create: { assumptionId, ...data },
        update: data,
      })
      return assumption
    },
    clearAssumptionMetric: async (_: unknown, { assumptionId }: { assumptionId: string }) => {
      const assumption = await findAssumption(assumptionId)
      await prisma.assumptionMetric.deleteMany({ where: { assumptionId } })
      return assumption
    },
  },

  Assumption: {
    metric: (assumption: { id: string }) =>
      prisma.assumptionMetric.findUnique({ where: { assumptionId: assumption.id } }),
  },

  AssumptionMetric: {
    connection: (metric: AssumptionMetric) =>
      prisma.analyticsConnection.findUnique({ where: { id: metric.connectionId } }),
    query: (metric: AssumptionMetric) => storedQuery(metric.query),
    aggregation: (metric: AssumptionMetric) => storedKeyMetric(metric).aggregation,
    rangeDays: (metric: AssumptionMetric) => storedKeyMetric(metric).rangeDays,
  },

  AnalyticsConnection: {
    keyMetricCount: (connection: AnalyticsConnection) =>
      prisma.assumptionMetric.count({ where: { connectionId: connection.id } }),
  },
}
