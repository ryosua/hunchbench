import { describe, expect, it } from 'vitest'
import type { RunRequest } from '../types.js'
import { filterExpression, ga4Requests, normalizePropertyId, parseGa4 } from './googleAnalytics.js'
import { parseSearch, searchRequests } from './searchConsole.js'

const request = (overrides: Partial<RunRequest> = {}): RunRequest => ({
  query: { metrics: ['eventCount'], filters: [] },
  range: { startDate: '2026-11-01', endDate: '2026-11-03' },
  previous: { startDate: '2026-10-29', endDate: '2026-10-31' },
  dailyFrom: '2026-11-01',
  rows: false,
  rowsByDay: false,
  ...overrides,
})

describe('GA4 requests', () => {
  it('normalizes a bare property number', () => {
    expect(normalizePropertyId(' 123456789 ')).toBe('properties/123456789')
    expect(normalizePropertyId('properties/1')).toBe('properties/1')
  })

  it('builds filters for each operator', () => {
    expect(
      filterExpression([
        { field: 'eventName', operator: 'equals', values: ['affiliate_click'] },
        { field: 'pagePath', operator: 'inList', values: ['/a', '/b'] },
      ])
    ).toEqual({
      andGroup: {
        expressions: [
          {
            filter: {
              fieldName: 'eventName',
              stringFilter: { matchType: 'EXACT', value: 'affiliate_click', caseSensitive: false },
            },
          },
          { filter: { fieldName: 'pagePath', inListFilter: { values: ['/a', '/b'] } } },
        ],
      },
    })
    expect(filterExpression([])).toBeUndefined()
  })

  it('asks for totals against the previous period and a daily series', () => {
    const requests = ga4Requests(request())
    expect(requests.totals.dateRanges).toEqual([
      { startDate: '2026-11-01', endDate: '2026-11-03', name: 'current' },
      { startDate: '2026-10-29', endDate: '2026-10-31', name: 'previous' },
    ])
    expect(requests.daily.dimensions).toEqual([{ name: 'date' }])
    expect(requests.rows).toBeUndefined()
  })

  it('adds row requests only when a dimension is set', () => {
    const requests = ga4Requests(
      request({
        query: { metrics: ['sessions'], dimension: 'sessionSource', limit: 5 },
        rows: true,
        rowsByDay: true,
      })
    )
    expect(requests.rows).toMatchObject({ dimensions: [{ name: 'sessionSource' }], limit: 5 })
    expect(requests.rowsByDay?.dimensions).toEqual([{ name: 'date' }, { name: 'sessionSource' }])
  })

  it('parses totals, a zero-filled daily series and rows', () => {
    const parsed = parseGa4(
      {
        totals: {
          rows: [
            { dimensionValues: [{ value: 'current' }], metricValues: [{ value: '30' }] },
            { dimensionValues: [{ value: 'previous' }], metricValues: [{ value: '20' }] },
          ],
        },
        daily: {
          rows: [
            { dimensionValues: [{ value: '20261101' }], metricValues: [{ value: '10' }] },
            { dimensionValues: [{ value: '20261103' }], metricValues: [{ value: '20' }] },
          ],
        },
      },
      request()
    )
    expect(parsed.series[0]).toEqual({
      metric: 'eventCount',
      total: 30,
      previousTotal: 20,
      daily: [
        { date: '2026-11-01', value: 10 },
        { date: '2026-11-02', value: 0 },
        { date: '2026-11-03', value: 20 },
      ],
    })
  })
})

describe('Search Console requests', () => {
  it('turns beginsWith and inList into regex filters', () => {
    const requests = searchRequests(
      request({
        query: {
          metrics: ['clicks'],
          filters: [
            { field: 'page', operator: 'beginsWith', values: ['https://a.com/blog'] },
            { field: 'query', operator: 'inList', values: ['meal kits', 'meal prep'] },
          ],
        },
      })
    )
    expect(requests.current.dimensionFilterGroups?.[0].filters).toEqual([
      { dimension: 'page', operator: 'includingRegex', expression: '^https://a\\.com/blog' },
      { dimension: 'query', operator: 'includingRegex', expression: '^(meal kits|meal prep)$' },
    ])
  })

  it('sorts rows by the first metric and keeps the limit', () => {
    const parsed = parseSearch(
      {
        current: { rows: [{ clicks: 9, impressions: 100 }] },
        previous: { rows: [{ clicks: 3, impressions: 50 }] },
        daily: { rows: [{ keys: ['2026-11-02'], clicks: 4, impressions: 40 }] },
        rows: {
          rows: [
            { keys: ['a'], clicks: 1, impressions: 10 },
            { keys: ['b'], clicks: 5, impressions: 90 },
            { keys: ['c'], clicks: 3, impressions: 30 },
          ],
        },
      },
      request({
        query: { metrics: ['impressions', 'clicks'], dimension: 'query', limit: 2 },
        rows: true,
      })
    )
    expect(parsed.series[0]).toMatchObject({ metric: 'impressions', total: 100, previousTotal: 50 })
    expect(parsed.series[1].daily).toEqual([
      { date: '2026-11-01', value: 0 },
      { date: '2026-11-02', value: 4 },
      { date: '2026-11-03', value: 0 },
    ])
    expect(parsed.rows).toEqual([
      { key: 'b', values: [90, 5] },
      { key: 'c', values: [30, 3] },
    ])
  })

  it('sorts position ascending, since lower is better', () => {
    const parsed = parseSearch(
      {
        rows: {
          rows: [
            { keys: ['far'], position: 30 },
            { keys: ['near'], position: 2 },
          ],
        },
      },
      request({ query: { metrics: ['position'], dimension: 'query' }, rows: true })
    )
    expect(parsed.rows.map((row) => row.key)).toEqual(['near', 'far'])
  })
})
