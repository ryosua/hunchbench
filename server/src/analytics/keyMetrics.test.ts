import { describe, expect, it } from 'vitest'
import { keyMetricReading, keyMetricRequest } from './keyMetrics.js'
import type { MetricResult } from './types.js'

const query = { metrics: ['newSubscribers'], dimension: 'status', filters: [] }

const result: MetricResult = {
  series: [
    {
      metric: 'newSubscribers',
      total: 42,
      previousTotal: 30,
      daily: [
        { date: '2026-11-26', value: 120 },
        { date: '2026-11-24', value: 100 },
        { date: '2026-11-25', value: 110 },
      ],
    },
  ],
  rows: [],
  rowsByDay: [],
}

describe('keyMetricRequest', () => {
  it('asks for the last rangeDays days and the period before for a total', () => {
    const request = keyMetricRequest(
      { query, aggregation: 'total', rangeDays: 30 },
      '2026-11-27',
      1
    )
    expect(request.range).toEqual({ startDate: '2026-10-28', endDate: '2026-11-26' })
    expect(request.previous).toEqual({ startDate: '2026-09-28', endDate: '2026-10-27' })
    expect(request.query.dimension).toBeNull()
  })

  it('asks for the last week of daily values for the latest value', () => {
    const request = keyMetricRequest(
      { query, aggregation: 'latest', rangeDays: 30 },
      '2026-11-27',
      0
    )
    expect(request.range).toEqual({ startDate: '2026-11-21', endDate: '2026-11-27' })
    expect(request.previous).toBeNull()
  })
})

describe('keyMetricReading', () => {
  const request = keyMetricRequest({ query, aggregation: 'total', rangeDays: 28 }, '2026-11-27', 1)

  it('reads the total and the previous total', () => {
    expect(keyMetricReading('total', request, result)).toMatchObject({
      value: 42,
      previousValue: 30,
      asOf: '2026-11-26',
    })
  })

  it('reads the most recent daily value and the day before', () => {
    expect(keyMetricReading('latest', request, result)).toMatchObject({
      value: 120,
      previousValue: 110,
      asOf: '2026-11-26',
    })
  })

  it('returns no value when the source returned no series', () => {
    expect(keyMetricReading('latest', request, { ...result, series: [] }).value).toBeNull()
  })
})
