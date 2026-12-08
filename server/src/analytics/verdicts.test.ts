import { describe, expect, it } from 'vitest'
import type { MetricResult } from './types.js'
import { combineVerdicts, dataEndFor, describeContext, evaluateRule } from './verdicts.js'

const format = (value: number) => String(value)

const result = (overrides: Partial<MetricResult> = {}): MetricResult => ({
  series: [{ metric: 'eventCount', total: 0, previousTotal: null, daily: [] }],
  rows: [],
  rowsByDay: [],
  ...overrides,
})

const withTotal = (total: number, previousTotal: number | null = null) =>
  result({ series: [{ metric: 'eventCount', total, previousTotal, daily: [] }] })

const context = (startDate: string, endDate: string, dataEnd: string) => ({
  window: { startDate, endDate },
  dataEnd,
  format,
})

describe('targetByDueDate', () => {
  const rule = { kind: 'targetByDueDate' as const, target: 100, minDays: 7 }

  it('validates when the pace so far projects past the target', () => {
    const evaluation = evaluateRule(
      rule,
      withTotal(60),
      context('2026-11-01', '2026-11-30', '2026-11-15')
    )
    expect(evaluation.verdict).toBe('onTrackToValidate')
    expect(evaluation.projection).toBe(120)
    expect(evaluation.headline).toBe('60 so far, projected 120 by Nov 30 (target 100)')
  })

  it('invalidates when the projection falls short', () => {
    const evaluation = evaluateRule(
      rule,
      withTotal(30),
      context('2026-11-01', '2026-11-30', '2026-11-15')
    )
    expect(evaluation.verdict).toBe('onTrackToInvalidate')
    expect(evaluation.projection).toBe(60)
  })

  it('waits for minDays before projecting', () => {
    const evaluation = evaluateRule(
      rule,
      withTotal(30),
      context('2026-11-01', '2026-11-30', '2026-11-03')
    )
    expect(evaluation.verdict).toBe('notEnoughData')
  })

  it('uses the final total once the window has ended', () => {
    const evaluation = evaluateRule(
      rule,
      withTotal(101),
      context('2026-11-01', '2026-11-30', '2026-11-30')
    )
    expect(evaluation.verdict).toBe('onTrackToValidate')
    expect(evaluation.projection).toBe(101)
    expect(evaluation.stats.map((stat) => stat.label)).toContain('Final')
  })
})

describe('atLeast and atMost', () => {
  it('validates atLeast as soon as the value is reached', () => {
    const rule = { kind: 'atLeast' as const, value: 50 }
    expect(
      evaluateRule(rule, withTotal(50), context('2026-11-01', '2026-11-30', '2026-11-05')).verdict
    ).toBe('onTrackToValidate')
  })

  it('invalidates atLeast when the window ends short', () => {
    const rule = { kind: 'atLeast' as const, value: 50 }
    expect(
      evaluateRule(rule, withTotal(10), context('2026-11-01', '2026-11-30', '2026-11-30')).verdict
    ).toBe('onTrackToInvalidate')
  })

  it('reports not enough data for atLeast below minSample', () => {
    const rule = { kind: 'atLeast' as const, value: 50, minSample: 20 }
    expect(
      evaluateRule(rule, withTotal(10), context('2026-11-01', '2026-11-30', '2026-11-05')).verdict
    ).toBe('notEnoughData')
  })

  it('invalidates atMost once the total goes over', () => {
    const rule = { kind: 'atMost' as const, value: 5 }
    expect(
      evaluateRule(rule, withTotal(6), context('2026-11-01', '2026-11-30', '2026-11-05')).verdict
    ).toBe('onTrackToInvalidate')
    expect(
      evaluateRule(rule, withTotal(4), context('2026-11-01', '2026-11-30', '2026-11-30')).verdict
    ).toBe('onTrackToValidate')
  })
})

describe('shareOf', () => {
  const rows = [
    { key: 'waiting_on_law', values: [12] },
    { key: 'hoa_or_landlord', values: [7] },
    { key: 'just_researching', values: [9] },
    { key: 'price', values: [17] },
  ]
  const rule = {
    kind: 'shareOf' as const,
    keys: ['waiting_on_law', 'hoa_or_landlord'],
    atLeast: 0.4,
    minSample: 30,
  }

  it('validates when the combined share reaches the threshold', () => {
    const evaluation = evaluateRule(
      rule,
      result({ rows }),
      context('2026-10-01', '2026-11-30', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('onTrackToValidate')
    expect(evaluation.headline).toContain('42% of 45')
  })

  it('invalidates when another single key beats the combined keys', () => {
    const evaluation = evaluateRule(
      rule,
      result({ rows: [...rows, { key: 'too_expensive', values: [30] }] }),
      context('2026-10-01', '2026-11-30', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('onTrackToInvalidate')
  })

  it('waits for minSample responses', () => {
    const evaluation = evaluateRule(
      rule,
      result({ rows: rows.slice(0, 2) }),
      context('2026-10-01', '2026-11-30', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('notEnoughData')
  })
})

describe('topRank', () => {
  const rows = [
    { key: 'google', values: [1900] },
    { key: '(direct)', values: [900] },
    { key: 'bing', values: [100] },
    { key: 'reddit', values: [56] },
    { key: 'reddit.com', values: [60] },
  ]

  it('ranks exact keys', () => {
    const rule = { kind: 'topRank' as const, key: 'reddit', withinTop: 3, minDays: 7 }
    const evaluation = evaluateRule(
      rule,
      result({ rows }),
      context('2026-11-01', '2026-11-30', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('onTrackToInvalidate')
    expect(evaluation.headline).toBe('"reddit" ranks #5 of 5 (needs top 3)')
  })

  it('groups keys that contain the text when match is contains', () => {
    const rule = {
      kind: 'topRank' as const,
      key: 'reddit',
      withinTop: 3,
      minDays: 7,
      match: 'contains' as const,
    }
    const evaluation = evaluateRule(
      rule,
      result({ rows }),
      context('2026-11-01', '2026-11-30', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('onTrackToValidate')
    expect(evaluation.headline).toBe('"reddit" ranks #3 of 4 (needs top 3)')
  })

  it('waits for minDays', () => {
    const rule = { kind: 'topRank' as const, key: 'google', withinTop: 3, minDays: 7 }
    expect(
      evaluateRule(rule, result({ rows }), context('2026-11-01', '2026-11-30', '2026-11-02'))
        .verdict
    ).toBe('notEnoughData')
  })
})

describe('beats', () => {
  const rule = {
    kind: 'beats' as const,
    key: 'reddit',
    otherKey: 'google',
    minCompleteWeeks: 1,
    match: 'contains' as const,
  }
  const day = (date: string, key: string, value: number) => ({ date, key, value })

  it('validates when the key wins a complete week', () => {
    const evaluation = evaluateRule(
      rule,
      result({
        rowsByDay: [
          day('2026-11-09', 'reddit', 40),
          day('2026-11-10', 'out.reddit.com', 30),
          day('2026-11-11', 'google', 60),
        ],
      }),
      context('2026-11-09', '2026-12-31', '2026-11-20')
    )
    expect(evaluation.verdict).toBe('onTrackToValidate')
  })

  it('ignores a win in a partial week', () => {
    const evaluation = evaluateRule(
      rule,
      result({ rowsByDay: [day('2026-11-12', 'reddit', 90), day('2026-11-12', 'google', 10)] }),
      context('2026-11-09', '2026-12-31', '2026-11-14')
    )
    expect(evaluation.verdict).toBe('notEnoughData')
  })

  it('invalidates when the window ends without a win', () => {
    const evaluation = evaluateRule(
      rule,
      result({ rowsByDay: [day('2026-11-10', 'reddit', 5), day('2026-11-10', 'google', 50)] }),
      context('2026-11-09', '2026-11-22', '2026-11-22')
    )
    expect(evaluation.verdict).toBe('onTrackToInvalidate')
  })
})

describe('describeContext', () => {
  it('compares the total with the previous period', () => {
    expect(
      describeContext(
        withTotal(150, 100),
        context('2026-11-01', '2026-11-30', '2026-11-30'),
        'Event count'
      ).headline
    ).toBe('150 event count · ▲ 50% vs the previous period')
  })
})

describe('combineVerdicts', () => {
  it('returns null without any rules', () => {
    expect(combineVerdicts([null, null])).toBeNull()
  })

  it('agrees when every decided verdict agrees', () => {
    expect(combineVerdicts(['onTrackToValidate', 'notEnoughData', 'onTrackToValidate'])).toBe(
      'onTrackToValidate'
    )
  })

  it('is inconclusive when verdicts disagree', () => {
    expect(combineVerdicts(['onTrackToValidate', 'onTrackToInvalidate'])).toBe('inconclusive')
  })

  it('is not enough data when nothing is decided yet', () => {
    expect(combineVerdicts(['notEnoughData', null])).toBe('notEnoughData')
  })
})

describe('dataEndFor', () => {
  it('stops at the latest available day', () => {
    expect(dataEndFor({ startDate: '2026-11-01', endDate: '2026-12-31' }, '2026-11-26')).toBe(
      '2026-11-26'
    )
  })

  it('stops at the window end once it has passed', () => {
    expect(dataEndFor({ startDate: '2026-11-01', endDate: '2026-11-20' }, '2026-11-26')).toBe(
      '2026-11-20'
    )
  })

  it('ends before the start when the window has not started', () => {
    expect(dataEndFor({ startDate: '2026-12-01', endDate: '2026-12-31' }, '2026-11-26')).toBe(
      '2026-11-30'
    )
  })
})
