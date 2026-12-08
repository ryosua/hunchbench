import type {
  AnalyticsConnection,
  AssumptionMetricInput,
  KeyMetricAggregation,
} from '../../graphql/analyticsTypes'
import type { AssumptionMetric } from '../../graphql/types'
import { cleanFilters, type QueryValue } from '../Analytics/queryHelpers'

export const KEY_METRICS_SECTION = 'Key Metrics'

export const RANGE_OPTIONS = [7, 28, 30, 90, 365]

export const DEFAULT_RANGE_DAYS = 28

export type KeyMetricSource = {
  enabled: boolean
  query: QueryValue
  aggregation: KeyMetricAggregation
  rangeDays: number
}

export const periodText = (aggregation: KeyMetricAggregation, rangeDays: number) =>
  aggregation === 'latest' ? 'latest' : `last ${rangeDays} days`

export const sourceFrom = (
  metric: AssumptionMetric | null | undefined,
  connections: AnalyticsConnection[]
): KeyMetricSource => ({
  enabled: Boolean(metric),
  query: {
    connectionId: metric?.connectionId ?? connections[0]?.id ?? '',
    metrics: metric?.query.metrics ?? [],
    dimension: '',
    filters:
      metric?.query.filters.map(({ field, operator, values }) => ({
        field,
        operator,
        values,
      })) ?? [],
  },
  aggregation: metric?.aggregation ?? 'total',
  rangeDays: metric?.rangeDays ?? DEFAULT_RANGE_DAYS,
})

export const isSourceComplete = (source: KeyMetricSource) =>
  !source.enabled || (Boolean(source.query.connectionId) && source.query.metrics.length > 0)

export const metricInput = (source: KeyMetricSource): AssumptionMetricInput => ({
  connectionId: source.query.connectionId,
  query: { metrics: source.query.metrics.slice(0, 1), filters: cleanFilters(source.query.filters) },
  aggregation: source.aggregation,
  rangeDays: source.rangeDays,
})
