export type MetricFormat = 'count' | 'percent' | 'decimal' | 'duration'

export type Verdict = 'notEnoughData' | 'onTrackToValidate' | 'onTrackToInvalidate' | 'inconclusive'

export type FilterOperator = 'equals' | 'contains' | 'beginsWith' | 'inList'

export type WidgetType = 'statGroup' | 'timeSeries' | 'topList' | 'activeTests' | 'keyMetrics'

export type KeyMetricAggregation = 'total' | 'latest'

export type ProviderField = {
  key: string
  label: string
  placeholder: string
  required: boolean
  helperText: string | null
}

export type FieldOption = { value: string; label: string; format: MetricFormat }

export type AnalyticsProviderInfo = {
  key: string
  label: string
  description: string
  configFields: ProviderField[]
  secretField: ProviderField | null
  metrics: FieldOption[]
  dimensions: FieldOption[]
  filterFields: FieldOption[]
  setupHint: string | null
  lagDays: number
}

export type ConfigEntry = { key: string; value: string }

export type AnalyticsConnection = {
  id: string
  ideaId: string
  provider: string
  providerLabel: string
  name: string
  description: string
  config: ConfigEntry[]
  hasSecret: boolean
  lastCheckedAt: string | null
  lastError: string | null
  lastErrorKind?: string | null
  widgetCount: number
  evidenceCount: number
  keyMetricCount: number
}

export type QueryFilter = { field: string; operator: FilterOperator; values: string[] }

export type AnalyticsQuery = {
  metrics: string[]
  dimension: string | null
  filters: QueryFilter[]
  limit: number | null
}

export type DashboardWidget = {
  id: string
  type: WidgetType
  title: string
  position: number
  width: number
  connectionId: string | null
  query: AnalyticsQuery | null
  flagAnomalies: boolean
}

export type Dashboard = {
  id: string
  ideaId: string
  rangeDays: number
  widgets: DashboardWidget[]
}

export type DateRange = { startDate: string; endDate: string }

export type DailyPoint = { date: string; value: number; mean: number | null; anomaly: boolean }

export type MetricColumn = { metric: string; label: string; format: MetricFormat }

export type MetricSeries = MetricColumn & {
  total: number
  previousTotal: number | null
  daily: DailyPoint[]
}

export type ResultRow = { key: string; values: number[] }

export type SourceError = {
  kind: string
  message: string
  provider?: string | null
  subject?: string | null
  subjectType?: string | null
}

export type WidgetData = {
  widgetId: string
  error: SourceError | null
  range: DateRange | null
  previousRange: DateRange | null
  fetchedAt: string
  columns: MetricColumn[]
  series: MetricSeries[]
  rows: ResultRow[]
}

export type VerdictRule = {
  kind: 'targetByDueDate' | 'atLeast' | 'atMost' | 'shareOf' | 'topRank' | 'beats'
  target?: number | null
  minDays?: number | null
  value?: number | null
  minSample?: number | null
  keys?: string[] | null
  atLeast?: number | null
  key?: string | null
  withinTop?: number | null
  otherKey?: string | null
  minCompleteWeeks?: number | null
  match?: 'exact' | 'contains' | null
}

export type AnalyticsEvidence = {
  connectionId: string
  connection: { id: string; name: string; provider: string; providerLabel: string }
  query: AnalyticsQuery
  startDate: string
  endDate: string | null
  rule: VerdictRule | null
  externalUrl: string | null
}

export type Evidence = {
  id: string
  testCardId: string
  type: string
  title: string
  position: number
  analytics: AnalyticsEvidence | null
}

export type Stat = { label: string; value: string }

export type EvidenceResult = {
  evidenceId: string | null
  verdict: Verdict | null
  headline: string
  stats: Stat[]
  target: number | null
  projection: number | null
  progress: number | null
  total: number | null
  format: MetricFormat
  error: SourceError | null
  window: DateRange
  dataEnd: string
  daily: { date: string; value: number }[]
  fetchedAt: string
}

export type EvidenceSummary = { testCardId: string; count: number; verdict: Verdict | null }

export type ActiveTest = {
  testCard: { id: string; description: string; dueDate: string | null; successCriteria: string }
  evidenceCount: number
  verdict: Verdict | null
  headline: string | null
  progress: number | null
  providers: string[]
}

export type AnalyticsQueryInput = {
  metrics: string[]
  dimension: string | null
  filters: QueryFilter[]
  limit: number | null
}

export type AnalyticsEvidenceInput = {
  title: string
  connectionId: string
  query: AnalyticsQueryInput
  startDate: string
  endDate: string | null
  rule: VerdictRule | null
  externalUrl: string | null
}

export type DashboardWidgetInput = {
  type: WidgetType
  title: string
  width: number
  connectionId: string | null
  query: AnalyticsQueryInput | null
  flagAnomalies: boolean
}

export type AnalyticsConnectionInput = {
  provider: string
  name: string
  config: ConfigEntry[]
  secret: string | null
}

export type KeyMetricValue = {
  assumptionId: string
  metric: string
  label: string
  format: MetricFormat
  aggregation: KeyMetricAggregation
  rangeDays: number
  value: number | null
  formatted: string | null
  previousValue: number | null
  asOf: string | null
  range: DateRange
  error: SourceError | null
  fetchedAt: string
}

export type KeyMetric = {
  assumption: { id: string; description: string }
  provider: string | null
  providerLabel: string | null
  value: KeyMetricValue | null
}

export type AssumptionMetricInput = {
  connectionId: string
  query: { metrics: string[]; filters: QueryFilter[] }
  aggregation: KeyMetricAggregation
  rangeDays: number
}
