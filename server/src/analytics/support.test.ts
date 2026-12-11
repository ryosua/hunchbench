import { describe, expect, it, vi } from 'vitest'
import { flagAnomalies } from './anomalies.js'
import { createCache } from './cache.js'
import { dashboardRange, datesIn, weeksIn } from './dates.js'
import { decryptSecret, encryptionKeyFrom, encryptSecret } from './secrets.js'
import { toSourceError, NotConfiguredError } from './sourceErrors.js'
import { parseQuery, parseRule } from './validation.js'

describe('flagAnomalies', () => {
  const history = Array.from({ length: 28 }, (_, index) => ({
    date: `2026-10-${String(index + 1).padStart(2, '0')}`,
    value: index % 2 === 0 ? 100 : 104,
  }))

  it('flags days more than two standard deviations from the trailing mean', () => {
    const points = flagAnomalies(
      [...history, { date: '2026-10-29', value: 103 }, { date: '2026-10-30', value: 400 }],
      '2026-10-29'
    )
    expect(points.map((point) => point.anomaly)).toEqual([false, true])
    expect(points[0].mean).toBe(102)
  })

  it('does not flag days without 28 days of history', () => {
    expect(flagAnomalies([{ date: '2026-10-01', value: 5 }], '2026-10-01')).toEqual([
      { date: '2026-10-01', value: 5, mean: null, anomaly: false },
    ])
  })
})

describe('dates', () => {
  it('ends the dashboard range at the provider lag and compares with the period before', () => {
    expect(dashboardRange('2026-11-27', 3, 7)).toEqual({
      current: { startDate: '2026-11-18', endDate: '2026-11-24' },
      previous: { startDate: '2026-11-11', endDate: '2026-11-17' },
    })
  })

  it('lists the days in a range', () => {
    expect(datesIn({ startDate: '2026-11-29', endDate: '2026-12-01' })).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ])
  })

  it('marks Monday-to-Sunday weeks that are inside the range as complete', () => {
    expect(weeksIn({ startDate: '2026-11-03', endDate: '2026-11-22' })).toEqual([
      { monday: '2026-11-02', complete: false },
      { monday: '2026-11-09', complete: true },
      { monday: '2026-11-16', complete: true },
    ])
  })
})

describe('createCache', () => {
  it('reuses a value until it expires or is refreshed', async () => {
    let now = 0
    const cache = createCache(1000, () => now)
    const load = vi.fn(async () => 'value')
    await cache('key', load)
    await cache('key', load)
    expect(load).toHaveBeenCalledTimes(1)
    await cache('key', load, true)
    now = 2000
    await cache('key', load)
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('does not keep failures', async () => {
    const cache = createCache(1000, () => 0)
    await expect(cache('key', async () => Promise.reject(new Error('boom')))).rejects.toThrow(
      'boom'
    )
    await expect(cache('key', async () => 'ok')).resolves.toBe('ok')
  })
})

describe('secrets', () => {
  const key = encryptionKeyFrom(Buffer.alloc(32, 7).toString('base64'))

  it('round-trips a secret without storing it in plain text', () => {
    const stored = encryptSecret('sender-token', key)
    expect(stored).not.toContain('sender-token')
    expect(decryptSecret(stored, key)).toBe('sender-token')
  })

  it('rejects a tampered secret', () => {
    const [version, iv, tag] = encryptSecret('sender-token', key).split(':')
    const forged = [version, iv, tag, Buffer.from('other').toString('base64')].join(':')
    expect(() => decryptSecret(forged, key)).toThrow()
  })

  it('explains a missing or short key', () => {
    expect(() => encryptionKeyFrom(undefined)).toThrow('CREDENTIALS_ENCRYPTION_KEY is not set')
    expect(() => encryptionKeyFrom('c2hvcnQ=')).toThrow('must be 32 bytes')
  })
})

describe('toSourceError', () => {
  it('classifies configuration, credential and other errors', () => {
    expect(toSourceError(new NotConfiguredError('Add a property')).kind).toBe('notConfigured')
    expect(toSourceError(new Error('Could not load the default credentials')).kind).toBe(
      'credentials'
    )
    expect(toSourceError(new Error('7 PERMISSION_DENIED: User does not have access')).kind).toBe(
      'permission'
    )
    expect(toSourceError(new Error('socket hang up'))).toEqual({
      kind: 'other',
      message: 'socket hang up',
    })
  })
})

describe('validation', () => {
  it('accepts a query and drops nothing it needs', () => {
    expect(
      parseQuery({
        metrics: ['eventCount'],
        filters: [{ field: 'eventName', operator: 'equals', values: ['signup'] }],
      })
    ).toEqual({
      metrics: ['eventCount'],
      filters: [{ field: 'eventName', operator: 'equals', values: ['signup'] }],
    })
  })

  it('rejects a query without metrics or with an unknown operator', () => {
    expect(() => parseQuery({ metrics: [] })).toThrow('Invalid analytics query')
    expect(() =>
      parseQuery({ metrics: ['a'], filters: [{ field: 'x', operator: 'like', values: ['y'] }] })
    ).toThrow('Invalid analytics query')
  })

  it('reads a flat GraphQL rule input into a typed rule', () => {
    expect(
      parseRule({
        kind: 'topRank',
        key: 'reddit',
        withinTop: 3,
        minDays: 7,
        target: null,
        match: 'contains',
      })
    ).toEqual({ kind: 'topRank', key: 'reddit', withinTop: 3, minDays: 7, match: 'contains' })
    expect(parseRule(null)).toBeNull()
  })

  it('names the missing field of a rule', () => {
    expect(() => parseRule({ kind: 'targetByDueDate', target: 100 })).toThrow('minDays')
  })
})

describe('toSourceError kinds', () => {
  it('flags quota and rate limit errors', () => {
    expect(toSourceError(new Error('8 RESOURCE_EXHAUSTED: Exhausted property tokens')).kind).toBe(
      'quota'
    )
    expect(toSourceError(new Error('Sender.net returned 429 Too Many Requests')).kind).toBe('quota')
  })

  it('names the metric the provider did not recognize', () => {
    expect(
      toSourceError(
        new Error('3 INVALID_ARGUMENT: Field xyz is not a valid metric.'),
        'Google Analytics'
      )
    ).toEqual({
      kind: 'invalidQuery',
      message: '3 INVALID_ARGUMENT: Field xyz is not a valid metric.',
      provider: 'Google Analytics',
      subject: 'xyz',
      subjectType: 'metric',
    })
  })
})

describe('toSourceError details', () => {
  it('adds the details a gRPC error keeps apart from its message', () => {
    const error = Object.assign(new Error('3 INVALID_ARGUMENT: '), {
      details: 'Field Event count is not a valid metric.',
    })
    expect(toSourceError(error).message).toBe(
      '3 INVALID_ARGUMENT: Field Event count is not a valid metric.'
    )
  })
})
