import { searchconsole, type searchconsole_v1 } from '@googleapis/searchconsole'
import { addDays, datesIn } from '../dates.js'
import { NotConfiguredError } from '../sourceErrors.js'
import type { AnalyticsProvider, MetricResult, QueryFilter, RunRequest } from '../types.js'
import { createGoogleAuth, googleSetupHint, onGoogleCredentialsChange } from './google.js'

export type SearchRequest = searchconsole_v1.Schema$SearchAnalyticsQueryRequest
export type SearchResponse = searchconsole_v1.Schema$SearchAnalyticsQueryResponse
type SearchRow = searchconsole_v1.Schema$ApiDataRow

const DEFAULT_TOP_ROWS = 10
const SORT_ROW_LIMIT = 1000
const MAX_ROWS = 25000
export const SEARCH_METRICS = ['clicks', 'impressions', 'ctr', 'position'] as const
type SearchMetric = (typeof SEARCH_METRICS)[number]

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const filterFor = ({ field, operator, values }: QueryFilter) => {
  if (operator === 'equals') return { dimension: field, operator: 'equals', expression: values[0] }
  if (operator === 'contains') {
    return { dimension: field, operator: 'contains', expression: values[0] }
  }
  if (operator === 'beginsWith') {
    return {
      dimension: field,
      operator: 'includingRegex',
      expression: `^${escapeRegex(values[0] ?? '')}`,
    }
  }
  return {
    dimension: field,
    operator: 'includingRegex',
    expression: `^(${values.map(escapeRegex).join('|')})$`,
  }
}

const filterGroups = (filters: QueryFilter[] = []) =>
  filters.length ? [{ groupType: 'and', filters: filters.map(filterFor) }] : undefined

export type SearchRequests = {
  current: SearchRequest
  previous?: SearchRequest
  daily: SearchRequest
  rows?: SearchRequest
  rowsByDay?: SearchRequest
}

export const searchRequests = (request: RunRequest): SearchRequests => {
  const { query, range, previous, dailyFrom } = request
  const dimensionFilterGroups = filterGroups(query.filters)
  const base = { type: 'web', dimensionFilterGroups }
  return {
    current: { ...base, ...range },
    ...(previous ? { previous: { ...base, ...previous } } : {}),
    daily: {
      ...base,
      startDate: dailyFrom,
      endDate: range.endDate,
      dimensions: ['date'],
      rowLimit: MAX_ROWS,
    },
    ...(request.rows && query.dimension
      ? { rows: { ...base, ...range, dimensions: [query.dimension], rowLimit: SORT_ROW_LIMIT } }
      : {}),
    ...(request.rowsByDay && query.dimension
      ? {
          rowsByDay: {
            ...base,
            ...range,
            dimensions: ['date', query.dimension],
            rowLimit: MAX_ROWS,
          },
        }
      : {}),
  }
}

const isSearchMetric = (metric: string): metric is SearchMetric =>
  (SEARCH_METRICS as readonly string[]).includes(metric)

const valueOf = (row: SearchRow | undefined, metric: string) =>
  row && isSearchMetric(metric) ? (row[metric] ?? 0) : 0

export type SearchResponses = Partial<Record<keyof SearchRequests, SearchResponse>>

export const parseSearch = (responses: SearchResponses, request: RunRequest): MetricResult => {
  const { metrics } = request.query
  const dates = datesIn({ startDate: request.dailyFrom, endDate: request.range.endDate })
  const dailyRows = new Map(
    (responses.daily?.rows ?? []).map((row) => [row.keys?.[0] ?? '', row] as const)
  )
  const sortMetric = metrics[0]
  const sortDescending = sortMetric !== 'position'
  return {
    series: metrics.map((metric) => ({
      metric,
      total: valueOf(responses.current?.rows?.[0], metric),
      previousTotal: request.previous ? valueOf(responses.previous?.rows?.[0], metric) : null,
      daily: dates.map((date) => ({ date, value: valueOf(dailyRows.get(date), metric) })),
    })),
    rows: (responses.rows?.rows ?? [])
      .map((row) => ({
        key: row.keys?.[0] ?? '',
        values: metrics.map((metric) => valueOf(row, metric)),
      }))
      .sort((a, b) => (sortDescending ? b.values[0] - a.values[0] : a.values[0] - b.values[0]))
      .slice(0, request.query.limit ?? DEFAULT_TOP_ROWS),
    rowsByDay: (responses.rowsByDay?.rows ?? []).map((row) => ({
      date: row.keys?.[0] ?? '',
      key: row.keys?.[1] ?? '',
      value: valueOf(row, sortMetric),
    })),
  }
}

let client: Promise<searchconsole_v1.Searchconsole> | undefined

onGoogleCredentialsChange(() => {
  client = undefined
})

const createClient = async () => searchconsole({ version: 'v1', auth: await createGoogleAuth() })

const query = async (siteUrl: string, requestBody: SearchRequest) => {
  client ??= createClient()
  return (await (await client).searchanalytics.query({ siteUrl, requestBody })).data
}

const siteOf = (config: Record<string, string>) => {
  if (!config.siteUrl)
    throw new NotConfiguredError('Add a Search Console site to this data source.')
  return config.siteUrl.trim()
}

export const searchConsole: AnalyticsProvider = {
  key: 'searchConsole',
  label: 'Google Search Console',
  description: 'Search clicks, queries and positions',
  configFields: [
    {
      key: 'siteUrl',
      label: 'Site',
      placeholder: 'sc-domain:example.com',
      required: true,
      helperText:
        'A domain property (sc-domain:example.com) or a URL prefix (https://example.com/).',
    },
  ],
  secretField: null,
  lagDays: 3,
  metrics: [
    { value: 'clicks', label: 'Clicks' },
    { value: 'impressions', label: 'Impressions' },
    { value: 'ctr', label: 'CTR', format: 'percent' },
    { value: 'position', label: 'Average position', format: 'decimal' },
  ],
  dimensions: [
    { value: 'query', label: 'Query' },
    { value: 'page', label: 'Page' },
    { value: 'country', label: 'Country' },
    { value: 'device', label: 'Device' },
  ],
  filterFields: [
    { value: 'query', label: 'Query' },
    { value: 'page', label: 'Page' },
    { value: 'country', label: 'Country' },
    { value: 'device', label: 'Device' },
  ],
  presets: [
    {
      key: 'searchPerformance',
      title: 'Search performance',
      type: 'statGroup',
      width: 12,
      query: { metrics: ['clicks', 'impressions', 'ctr', 'position'] },
      flagAnomalies: false,
    },
    {
      key: 'topQueries',
      title: 'Top queries',
      type: 'topList',
      width: 6,
      query: {
        metrics: ['impressions', 'clicks', 'ctr', 'position'],
        dimension: 'query',
        limit: 15,
      },
      flagAnomalies: false,
    },
    {
      key: 'clicksByDay',
      title: 'Search clicks',
      type: 'timeSeries',
      width: 6,
      query: { metrics: ['clicks'] },
      flagAnomalies: false,
    },
  ],
  setupHint: googleSetupHint(
    'Search Console',
    'In Search Console → Settings → Users and permissions, add the app’s service account with Restricted access:'
  ),
  describe: (config) => config.siteUrl ?? '',
  testConnection: async ({ config }) => {
    const siteUrl = siteOf(config)
    const end = addDays(new Date().toISOString().slice(0, 10), -3)
    const response = await query(siteUrl, { startDate: addDays(end, -27), endDate: end })
    const clicks = response.rows?.[0]?.clicks ?? 0
    return `Connected. ${clicks.toLocaleString('en-US')} search clicks in the last 28 days of data.`
  },
  run: async ({ config }, request) => {
    const siteUrl = siteOf(config)
    const requests = searchRequests(request)
    const entries = await Promise.all(
      Object.entries(requests).map(
        async ([key, body]) => [key, await query(siteUrl, body)] as const
      )
    )
    return parseSearch(Object.fromEntries(entries) as SearchResponses, request)
  },
}
