import { BetaAnalyticsDataClient, protos } from '@google-analytics/data'
import { datesIn } from '../dates.js'
import { NotConfiguredError } from '../sourceErrors.js'
import { limitConcurrency, retryOnConcurrencyQuota } from '../throttle.js'
import type {
  AnalyticsProvider,
  DailyPoint,
  MetricResult,
  QueryFilter,
  RunRequest,
} from '../types.js'
import {
  GOOGLE_SCOPES,
  googleSetupHint,
  onGoogleCredentialsChange,
  serviceAccountCredentials,
} from './google.js'

export type ReportRequest = protos.google.analytics.data.v1beta.IRunReportRequest
export type ReportResponse = protos.google.analytics.data.v1beta.IRunReportResponse
type FilterExpression = protos.google.analytics.data.v1beta.IFilterExpression

const MAX_CONCURRENT_REQUESTS = 4
const ROW_LIMIT = 10000
const DEFAULT_TOP_ROWS = 10

export const normalizePropertyId = (value: string) => {
  const trimmed = value.trim()
  if (/^\d+$/.test(trimmed)) return `properties/${trimmed}`
  return trimmed
}

const filterFor = ({ field, operator, values }: QueryFilter): FilterExpression => {
  if (operator === 'inList') return { filter: { fieldName: field, inListFilter: { values } } }
  const matchType = { equals: 'EXACT', contains: 'CONTAINS', beginsWith: 'BEGINS_WITH' }[
    operator
  ] as 'EXACT' | 'CONTAINS' | 'BEGINS_WITH'
  return {
    filter: {
      fieldName: field,
      stringFilter: { matchType, value: values[0] ?? '', caseSensitive: false },
    },
  }
}

export const filterExpression = (filters: QueryFilter[] = []): FilterExpression | undefined => {
  if (filters.length === 0) return undefined
  if (filters.length === 1) return filterFor(filters[0])
  return { andGroup: { expressions: filters.map(filterFor) } }
}

export type Ga4Requests = {
  totals: ReportRequest
  daily: ReportRequest
  rows?: ReportRequest
  rowsByDay?: ReportRequest
}

export const ga4Requests = (request: RunRequest): Ga4Requests => {
  const { query, range, previous, dailyFrom } = request
  const metrics = query.metrics.map((name) => ({ name }))
  const dimensionFilter = filterExpression(query.filters)
  const dimension = query.dimension
  return {
    totals: {
      dateRanges: previous
        ? [
            { ...range, name: 'current' },
            { ...previous, name: 'previous' },
          ]
        : [{ ...range, name: 'current' }],
      metrics,
      dimensionFilter,
    },
    daily: {
      dateRanges: [{ startDate: dailyFrom, endDate: range.endDate }],
      dimensions: [{ name: 'date' }],
      metrics,
      dimensionFilter,
      orderBys: [{ dimension: { dimensionName: 'date' } }],
      limit: ROW_LIMIT,
    },
    ...(request.rows && dimension
      ? {
          rows: {
            dateRanges: [range],
            dimensions: [{ name: dimension }],
            metrics,
            dimensionFilter,
            orderBys: [{ metric: { metricName: query.metrics[0] }, desc: true }],
            limit: query.limit ?? DEFAULT_TOP_ROWS,
          },
        }
      : {}),
    ...(request.rowsByDay && dimension
      ? {
          rowsByDay: {
            dateRanges: [range],
            dimensions: [{ name: 'date' }, { name: dimension }],
            metrics: [metrics[0]],
            dimensionFilter,
            limit: ROW_LIMIT,
          },
        }
      : {}),
  }
}

type Row = { dimensions: string[]; metrics: number[] }

const rowsOf = (response: ReportResponse | undefined): Row[] =>
  (response?.rows ?? []).map((row) => ({
    dimensions: (row.dimensionValues ?? []).map((value) => value.value ?? ''),
    metrics: (row.metricValues ?? []).map((value) => Number(value.value ?? 0)),
  }))

export const fromGaDate = (value: string) =>
  `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`

export type Ga4Responses = Partial<Record<keyof Ga4Requests, ReportResponse>>

export const parseGa4 = (responses: Ga4Responses, request: RunRequest): MetricResult => {
  const totals = rowsOf(responses.totals)
  const daily = rowsOf(responses.daily)
  const dates = datesIn({ startDate: request.dailyFrom, endDate: request.range.endDate })
  const totalFor = (index: number, rangeName: string) => {
    const row =
      totals.find((candidate) => candidate.dimensions.includes(rangeName)) ??
      (rangeName === 'current' && !request.previous ? totals[0] : undefined)
    return row?.metrics[index] ?? 0
  }
  return {
    series: request.query.metrics.map((metric, index) => {
      const byDate = new Map(
        daily.map((row) => [fromGaDate(row.dimensions[0]), row.metrics[index]])
      )
      const points: DailyPoint[] = dates.map((date) => ({ date, value: byDate.get(date) ?? 0 }))
      return {
        metric,
        total: totalFor(index, 'current'),
        previousTotal: request.previous ? totalFor(index, 'previous') : null,
        daily: points,
      }
    }),
    rows: rowsOf(responses.rows).map((row) => ({ key: row.dimensions[0], values: row.metrics })),
    rowsByDay: rowsOf(responses.rowsByDay).map((row) => ({
      date: fromGaDate(row.dimensions[0]),
      key: row.dimensions[1],
      value: row.metrics[0],
    })),
  }
}

const reportRunner = async () => {
  const analyticsClient = new BetaAnalyticsDataClient({
    credentials: (await serviceAccountCredentials()) as never,
    scopes: GOOGLE_SCOPES,
  })
  return limitConcurrency(
    retryOnConcurrencyQuota(async (property: string, request: ReportRequest) => {
      const [response] = await analyticsClient.runReport({ ...request, property })
      return response
    }),
    MAX_CONCURRENT_REQUESTS
  )
}

let runner: ReturnType<typeof reportRunner> | undefined

onGoogleCredentialsChange(() => {
  runner = undefined
})

const runReport = async (property: string, request: ReportRequest) => {
  runner ??= reportRunner()
  return (await runner)(property, request)
}

const propertyOf = (config: Record<string, string>) => {
  if (!config.propertyId) throw new NotConfiguredError('Add a GA4 property ID to this data source.')
  return normalizePropertyId(config.propertyId)
}

export const googleAnalytics: AnalyticsProvider = {
  key: 'googleAnalytics',
  label: 'Google Analytics 4',
  description: 'Traffic, events and conversions',
  configFields: [
    {
      key: 'propertyId',
      label: 'Property ID',
      placeholder: 'properties/123456789',
      required: true,
      helperText: 'GA4 Admin → Property details. A plain number works too.',
    },
  ],
  secretField: null,
  lagDays: 1,
  metrics: [
    { value: 'activeUsers', label: 'Active users' },
    { value: 'newUsers', label: 'New users' },
    { value: 'sessions', label: 'Sessions' },
    { value: 'screenPageViews', label: 'Page views' },
    { value: 'engagementRate', label: 'Engagement rate', format: 'percent' },
    { value: 'averageSessionDuration', label: 'Average session duration', format: 'duration' },
    { value: 'eventCount', label: 'Event count' },
    { value: 'keyEvents', label: 'Key events' },
    { value: 'totalUsers', label: 'Total users' },
  ],
  dimensions: [
    { value: 'pagePath', label: 'Page path' },
    { value: 'landingPage', label: 'Landing page' },
    { value: 'sessionSource', label: 'Session source' },
    { value: 'sessionMedium', label: 'Session medium' },
    { value: 'sessionDefaultChannelGroup', label: 'Channel group' },
    { value: 'eventName', label: 'Event name' },
    { value: 'country', label: 'Country' },
    { value: 'deviceCategory', label: 'Device' },
  ],
  filterFields: [
    { value: 'eventName', label: 'Event name' },
    { value: 'pagePath', label: 'Page path' },
    { value: 'sessionSource', label: 'Session source' },
    { value: 'sessionMedium', label: 'Session medium' },
    { value: 'country', label: 'Country' },
  ],
  presets: [
    {
      key: 'visitors',
      title: 'Visitors',
      type: 'statGroup',
      width: 6,
      query: { metrics: ['activeUsers', 'sessions', 'engagementRate'] },
      flagAnomalies: false,
    },
    {
      key: 'pageViews',
      title: 'Page views',
      type: 'timeSeries',
      width: 6,
      query: { metrics: ['screenPageViews'] },
      flagAnomalies: true,
    },
    {
      key: 'topPages',
      title: 'Top pages',
      type: 'topList',
      width: 6,
      query: { metrics: ['screenPageViews', 'activeUsers'], dimension: 'pagePath', limit: 10 },
      flagAnomalies: false,
    },
    {
      key: 'trafficSources',
      title: 'Traffic sources',
      type: 'topList',
      width: 6,
      query: { metrics: ['sessions', 'engagementRate'], dimension: 'sessionSource', limit: 10 },
      flagAnomalies: false,
    },
  ],
  setupHint: googleSetupHint(
    'Google Analytics',
    'In GA4 Admin → Property access management, give Viewer access to the app’s service account:'
  ),
  describe: (config) => (config.propertyId ? normalizePropertyId(config.propertyId) : ''),
  testConnection: async ({ config }) => {
    const property = propertyOf(config)
    const response = await runReport(property, {
      dateRanges: [{ startDate: '28daysAgo', endDate: 'yesterday' }],
      metrics: [{ name: 'activeUsers' }],
    })
    const users = Number(response.rows?.[0]?.metricValues?.[0]?.value ?? 0)
    return `Connected. ${users.toLocaleString('en-US')} active users in the last 28 days.`
  },
  run: async ({ config }, request) => {
    const property = propertyOf(config)
    const requests = ga4Requests(request)
    const entries = await Promise.all(
      Object.entries(requests).map(
        async ([key, report]) => [key, await runReport(property, report)] as const
      )
    )
    return parseGa4(Object.fromEntries(entries) as Ga4Responses, request)
  },
}
