import type { AnalyticsConnection } from '../generated/prisma/client.js'
import { ANOMALY_HISTORY_DAYS, flagAnomalies } from './anomalies.js'
import { createCache } from './cache.js'
import { addDays, dashboardRange, latestDate, localToday, previousRange } from './dates.js'
import { formatMetric } from './format.js'
import {
  keyMetricReading,
  keyMetricRequest,
  type KeyMetricReading,
  type KeyMetricSettings,
} from './keyMetrics.js'
import { metricFormat, metricLabel, providerFor } from './registry.js'
import { decryptSecret, serverKey } from './secrets.js'
import { toSourceError } from './sourceErrors.js'
import type {
  AnalyticsQuery,
  AnomalyPoint,
  DailyPoint,
  DateRange,
  Evaluation,
  MetricFormat,
  MetricResult,
  ProviderContext,
  ResultRow,
  RunRequest,
  SourceError,
  Verdict,
  VerdictRule,
} from './types.js'
import { dataEndFor, describeContext, evaluateRule, evidenceWindowEnd } from './verdicts.js'

const CACHE_MS = 5 * 60 * 1000
const ALL_ROWS = 1000

const cached = createCache(CACHE_MS)

export const configOf = (connection: Pick<AnalyticsConnection, 'config'>): Record<string, string> =>
  Object.fromEntries(
    Object.entries((connection.config ?? {}) as Record<string, unknown>)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)])
  )

export const contextOf = (
  connection: Pick<AnalyticsConnection, 'config' | 'secret'>
): ProviderContext => ({
  config: configOf(connection),
  secret: connection.secret ? decryptSecret(connection.secret, serverKey()) : null,
})

const runQuery = (
  connection: AnalyticsConnection,
  request: RunRequest,
  refresh: boolean
): Promise<MetricResult> =>
  cached(
    `${connection.id}:${connection.updatedAt.toISOString()}:${JSON.stringify(request)}`,
    () => providerFor(connection.provider).run(contextOf(connection), request),
    refresh
  )

export type Column = { metric: string; label: string; format: MetricFormat }

export type SeriesData = Column & {
  total: number
  previousTotal: number | null
  daily: AnomalyPoint[]
}

export type WidgetData = {
  error: SourceError | null
  range: { current: DateRange; previous: DateRange } | null
  fetchedAt: string
  series: SeriesData[]
  columns: Column[]
  rows: ResultRow[]
}

type WidgetInput = {
  type: string
  query: AnalyticsQuery
  flagAnomalies: boolean
}

const columnsFor = (connection: AnalyticsConnection, metrics: string[]): Column[] => {
  const provider = providerFor(connection.provider)
  return metrics.map((metric) => ({
    metric,
    label: metricLabel(provider, metric),
    format: metricFormat(provider, metric),
  }))
}

const plainPoints = (daily: DailyPoint[], from: string): AnomalyPoint[] =>
  daily
    .filter((point) => point.date >= from)
    .map((point) => ({ ...point, mean: null, anomaly: false }))

export const widgetData = async (
  connection: AnalyticsConnection,
  widget: WidgetInput,
  rangeDays: number,
  refresh: boolean,
  today = localToday()
): Promise<WidgetData> => {
  const provider = providerFor(connection.provider)
  const range = dashboardRange(today, provider.lagDays, rangeDays)
  const columns = columnsFor(connection, widget.query.metrics)
  const fetchedAt = new Date().toISOString()
  try {
    const result = await runQuery(
      connection,
      {
        query: widget.query,
        range: range.current,
        previous: range.previous,
        dailyFrom: widget.flagAnomalies
          ? addDays(range.current.startDate, -ANOMALY_HISTORY_DAYS)
          : range.current.startDate,
        rows: widget.type === 'topList',
        rowsByDay: false,
      },
      refresh
    )
    return {
      error: null,
      range,
      fetchedAt,
      columns,
      rows: result.rows,
      series: result.series.map((series, index) => ({
        ...columns[index],
        total: series.total,
        previousTotal: series.previousTotal,
        daily: widget.flagAnomalies
          ? flagAnomalies(series.daily, range.current.startDate)
          : plainPoints(series.daily, range.current.startDate),
      })),
    }
  } catch (error) {
    return {
      error: toSourceError(error, provider.label),
      range,
      fetchedAt,
      columns,
      rows: [],
      series: [],
    }
  }
}

export type EvidenceInput = {
  query: AnalyticsQuery
  startDate: string
  endDate: string | null
  rule: VerdictRule | null
}

export type EvidenceResult = Evaluation & {
  error: SourceError | null
  window: DateRange
  dataEnd: string
  progress: number | null
  total: number | null
  format: MetricFormat
  daily: DailyPoint[]
  fetchedAt: string
}

const needsRows = (rule: VerdictRule | null) => rule?.kind === 'shareOf' || rule?.kind === 'topRank'

const progressOf = (rule: VerdictRule | null, evaluation: Evaluation, total: number | null) =>
  (rule?.kind === 'targetByDueDate' || rule?.kind === 'atLeast') &&
  evaluation.target &&
  total !== null
    ? Math.min(1, total / evaluation.target)
    : null

export const evidenceResult = async (
  connection: AnalyticsConnection,
  evidence: EvidenceInput,
  dueDate: string | null,
  refresh: boolean,
  today = localToday()
): Promise<EvidenceResult> => {
  const provider = providerFor(connection.provider)
  const metric = evidence.query.metrics[0] ?? ''
  const format = metricFormat(provider, metric)
  const formatter = (value: number) => formatMetric(value, format)
  const latest = latestDate(today, provider.lagDays)
  const window = {
    startDate: evidence.startDate,
    endDate: evidenceWindowEnd(evidence.endDate, dueDate, latest),
  }
  const dataEnd = dataEndFor(window, latest)
  const base = {
    window,
    dataEnd,
    format,
    fetchedAt: new Date().toISOString(),
    target: null,
    projection: null,
    progress: null,
    total: null,
    daily: [],
    stats: [],
  }
  if (dataEnd < window.startDate) {
    return {
      ...base,
      error: null,
      verdict: evidence.rule ? 'notEnoughData' : null,
      headline: `Data starts on ${window.startDate}. Nothing to measure yet.`,
    }
  }
  const range = { startDate: window.startDate, endDate: dataEnd }
  try {
    const result = await runQuery(
      connection,
      {
        query: {
          ...evidence.query,
          limit: needsRows(evidence.rule) ? ALL_ROWS : evidence.query.limit,
        },
        range,
        previous: evidence.rule ? null : previousRange(range),
        dailyFrom: range.startDate,
        rows: needsRows(evidence.rule) && Boolean(evidence.query.dimension),
        rowsByDay: evidence.rule?.kind === 'beats',
      },
      refresh
    )
    const context = { window, dataEnd, format: formatter }
    const evaluation = evidence.rule
      ? evaluateRule(evidence.rule, result, context)
      : describeContext(result, context, metricLabel(provider, metric))
    const total = result.series[0]?.total ?? null
    return {
      ...base,
      ...evaluation,
      error: null,
      total,
      progress: progressOf(evidence.rule, evaluation, total),
      daily: result.series[0]?.daily ?? [],
    }
  } catch (error) {
    return {
      ...base,
      error: toSourceError(error, provider.label),
      verdict: null,
      headline: 'The data source did not load',
    }
  }
}

export const runAdHocQuery = async (
  connection: AnalyticsConnection,
  query: AnalyticsQuery,
  range: DateRange,
  refresh: boolean
) => {
  const result = await runQuery(
    connection,
    {
      query,
      range,
      previous: previousRange(range),
      dailyFrom: range.startDate,
      rows: Boolean(query.dimension),
      rowsByDay: false,
    },
    refresh
  )
  return { columns: columnsFor(connection, query.metrics), ...result }
}

export type KeyMetricValue = KeyMetricReading &
  Column & {
    formatted: string | null
    error: SourceError | null
    fetchedAt: string
  }

export const keyMetricValue = async (
  connection: AnalyticsConnection,
  settings: KeyMetricSettings,
  refresh: boolean,
  today = localToday()
): Promise<KeyMetricValue> => {
  const provider = providerFor(connection.provider)
  const [column] = columnsFor(connection, settings.query.metrics.slice(0, 1))
  const request = keyMetricRequest(settings, today, provider.lagDays)
  const fetchedAt = new Date().toISOString()
  try {
    const reading = keyMetricReading(
      settings.aggregation,
      request,
      await runQuery(connection, request, refresh)
    )
    return {
      ...column,
      ...reading,
      formatted: reading.value === null ? null : formatMetric(reading.value, column.format),
      error: null,
      fetchedAt,
    }
  } catch (error) {
    return {
      ...column,
      value: null,
      previousValue: null,
      asOf: null,
      range: request.range,
      formatted: null,
      error: toSourceError(error, provider.label),
      fetchedAt,
    }
  }
}

export const testConnection = async (
  connection: Pick<AnalyticsConnection, 'provider' | 'config' | 'secret'>
) => {
  const provider = providerFor(connection.provider)
  try {
    const message = await provider.testConnection(contextOf(connection))
    return { ok: true, message, error: null }
  } catch (error) {
    const sourceError = toSourceError(error, provider.label)
    return { ok: false, message: sourceError.message, error: sourceError }
  }
}

export const VERDICT_TO_STATUS: Record<Verdict, string | null> = {
  onTrackToValidate: 'validated',
  onTrackToInvalidate: 'invalidated',
  inconclusive: 'inconclusive',
  notEnoughData: null,
}
