export type DateRange = { startDate: string; endDate: string }

export type FilterOperator = 'equals' | 'contains' | 'beginsWith' | 'inList'

export type QueryFilter = { field: string; operator: FilterOperator; values: string[] }

export type AnalyticsQuery = {
  metrics: string[]
  dimension?: string | null
  filters?: QueryFilter[]
  limit?: number | null
}

export type DailyPoint = { date: string; value: number }

export type AnomalyPoint = DailyPoint & { mean: number | null; anomaly: boolean }

export type MetricSeries = {
  metric: string
  total: number
  previousTotal: number | null
  daily: DailyPoint[]
}

export type ResultRow = { key: string; values: number[] }

export type DayKeyValue = { date: string; key: string; value: number }

export type MetricResult = {
  series: MetricSeries[]
  rows: ResultRow[]
  rowsByDay: DayKeyValue[]
}

export type RunRequest = {
  query: AnalyticsQuery
  range: DateRange
  previous: DateRange | null
  dailyFrom: string
  rows: boolean
  rowsByDay: boolean
}

export type Verdict = 'notEnoughData' | 'onTrackToValidate' | 'onTrackToInvalidate' | 'inconclusive'

export type VerdictRule =
  | { kind: 'targetByDueDate'; target: number; minDays: number }
  | { kind: 'atLeast'; value: number; minSample?: number }
  | { kind: 'atMost'; value: number; minSample?: number }
  | { kind: 'shareOf'; keys: string[]; atLeast: number; minSample: number; match?: KeyMatch }
  | { kind: 'topRank'; key: string; withinTop: number; minDays: number; match?: KeyMatch }
  | { kind: 'beats'; key: string; otherKey: string; minCompleteWeeks: number; match?: KeyMatch }

export type KeyMatch = 'exact' | 'contains'

export type Stat = { label: string; value: string }

export type Evaluation = {
  verdict: Verdict | null
  headline: string
  stats: Stat[]
  target: number | null
  projection: number | null
}

export type SourceErrorKind =
  'credentials' | 'permission' | 'quota' | 'invalidQuery' | 'notConfigured' | 'other'

export type SourceError = {
  kind: SourceErrorKind
  message: string
  provider?: string
  subject?: string
  subjectType?: string
}

export type FieldOption = { value: string; label: string; format?: MetricFormat }

export type MetricFormat = 'count' | 'percent' | 'decimal' | 'duration'

export type ConfigField = {
  key: string
  label: string
  placeholder: string
  required: boolean
  helperText?: string
}

export type WidgetType = 'statGroup' | 'timeSeries' | 'topList' | 'activeTests' | 'keyMetrics'

export type WidgetPreset = {
  key: string
  title: string
  type: WidgetType
  width: number
  query: AnalyticsQuery
  flagAnomalies: boolean
}

export type ProviderContext = {
  config: Record<string, string>
  secret: string | null
}

export type AnalyticsProvider = {
  key: string
  label: string
  description: string
  configFields: ConfigField[]
  secretField: ConfigField | null
  metrics: FieldOption[]
  dimensions: FieldOption[]
  filterFields: FieldOption[]
  presets: WidgetPreset[]
  lagDays: number
  setupHint: () => Promise<string | null>
  describe: (config: Record<string, string>) => string
  testConnection: (context: ProviderContext) => Promise<string>
  run: (context: ProviderContext, request: RunRequest) => Promise<MetricResult>
}
