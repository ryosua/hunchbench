import { describe, expect, it } from 'vitest'
import { changeBetween, describeRule, formatMetric, formatRange } from './format'

describe('formatMetric', () => {
  it('formats counts, percents, decimals and durations', () => {
    expect(formatMetric(48210)).toBe('48,210')
    expect(formatMetric(2.25)).toBe('2.3')
    expect(formatMetric(0.0274, 'percent')).toBe('2.7%')
    expect(formatMetric(14.23, 'decimal')).toBe('14.2')
    expect(formatMetric(125, 'duration')).toBe('2m 5s')
  })
})

describe('changeBetween', () => {
  it('compares counts as a percent change', () => {
    expect(changeBetween(1284, 1146, 'count')).toEqual({
      text: '▲ 12%',
      direction: 'up',
      good: true,
    })
  })

  it('compares rates in percentage points', () => {
    expect(changeBetween(0.028, 0.029, 'percent')).toEqual({
      text: '▼ 0.1 pt',
      direction: 'down',
      good: false,
    })
  })

  it('treats a lower position as better', () => {
    expect(changeBetween(14.2, 15.5, 'decimal', true)).toEqual({
      text: '▼ 1.3',
      direction: 'down',
      good: true,
    })
  })

  it('has nothing to compare without a previous period', () => {
    expect(changeBetween(10, null, 'count')).toBeNull()
    expect(changeBetween(10, 0, 'count')?.text).toBe('▲ new')
  })
})

describe('describeRule', () => {
  it('describes each rule in plain words', () => {
    expect(describeRule(null)).toBe('No rule. Shown for context.')
    expect(describeRule({ kind: 'targetByDueDate', target: 100, minDays: 7 })).toBe(
      'Reach 100 by the end date, judged after 7 days'
    )
    expect(
      describeRule({ kind: 'shareOf', keys: ['law', 'hoa'], atLeast: 0.4, minSample: 30 })
    ).toBe('law + hoa at least 40% of 30+')
    expect(describeRule({ kind: 'topRank', key: 'reddit', withinTop: 3, match: 'contains' })).toBe(
      'reddit (contains) in the top 3'
    )
    expect(describeRule({ kind: 'beats', key: 'reddit', otherKey: 'google' })).toBe(
      'reddit beats google in a complete week'
    )
  })
})

describe('formatRange', () => {
  it('shows a short date range', () => {
    expect(formatRange({ startDate: '2026-10-30', endDate: '2026-11-26' })).toBe('Oct 30 – Nov 26')
  })
})
