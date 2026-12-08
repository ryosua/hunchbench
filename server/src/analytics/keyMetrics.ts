import { dashboardRange, latestDate, rangeEnding } from './dates.js'
import type { AnalyticsQuery, DateRange, MetricResult, RunRequest } from './types.js'

export type KeyMetricAggregation = 'total' | 'latest'

export const KEY_METRICS_SECTION = 'Key Metrics'

export const LATEST_WINDOW_DAYS = 7

export type KeyMetricSettings = {
  query: AnalyticsQuery
  aggregation: KeyMetricAggregation
  rangeDays: number
}

export type KeyMetricReading = {
  value: number | null
  previousValue: number | null
  asOf: string | null
  range: DateRange
}

export const keyMetricRequest = (
  settings: KeyMetricSettings,
  today: string,
  lagDays: number
): RunRequest => {
  if (settings.aggregation === 'latest') {
    const range = rangeEnding(latestDate(today, lagDays), LATEST_WINDOW_DAYS)
    return {
      query: { ...settings.query, dimension: null },
      range,
      previous: null,
      dailyFrom: range.startDate,
      rows: false,
      rowsByDay: false,
    }
  }
  const { current, previous } = dashboardRange(today, lagDays, settings.rangeDays)
  return {
    query: { ...settings.query, dimension: null },
    range: current,
    previous,
    dailyFrom: current.startDate,
    rows: false,
    rowsByDay: false,
  }
}

export const keyMetricReading = (
  aggregation: KeyMetricAggregation,
  request: RunRequest,
  result: MetricResult
): KeyMetricReading => {
  const series = result.series[0]
  if (!series) {
    return { value: null, previousValue: null, asOf: null, range: request.range }
  }
  if (aggregation === 'latest') {
    const daily = [...series.daily].sort((a, b) => a.date.localeCompare(b.date))
    const last = daily[daily.length - 1]
    const before = daily[daily.length - 2]
    return {
      value: last?.value ?? null,
      previousValue: before?.value ?? null,
      asOf: last?.date ?? null,
      range: request.range,
    }
  }
  return {
    value: series.total,
    previousValue: series.previousTotal,
    asOf: request.range.endDate,
    range: request.range,
  }
}
