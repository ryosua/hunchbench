import { describe, expect, it, vi } from 'vitest'
import type { RunRequest } from '../types.js'
import { fetchSubscribers, senderResult, type SenderSubscriber } from './sender.js'

const subscriber = (created: string, status: string, groups: string[] = []): SenderSubscriber => ({
  created: `${created} 10:00:00`,
  status: { email: status },
  subscriber_tags: groups.map((title, index) => ({ id: `g${index}`, title })),
})

const list = [
  subscriber('2026-10-20', 'active', ['Newsletter']),
  subscriber('2026-11-01', 'active', ['Newsletter']),
  subscriber('2026-11-02', 'non-subscribed'),
  subscriber('2026-11-03', 'active', ['Waitlist']),
  subscriber('2026-11-03', 'unsubscribed'),
]

const request = (overrides: Partial<RunRequest> = {}): RunRequest => ({
  query: { metrics: ['subscribers', 'newSubscribers', 'unconfirmed'] },
  range: { startDate: '2026-11-01', endDate: '2026-11-03' },
  previous: { startDate: '2026-10-29', endDate: '2026-10-31' },
  dailyFrom: '2026-11-01',
  rows: false,
  rowsByDay: false,
  ...overrides,
})

describe('senderResult', () => {
  it('counts active subscribers cumulatively and sign-ups within the range', () => {
    const [active, signUps, unconfirmed] = senderResult(list, request()).series
    expect(active).toMatchObject({ total: 3, previousTotal: 1 })
    expect(active.daily.map((point) => point.value)).toEqual([2, 2, 3])
    expect(signUps).toMatchObject({ total: 4, previousTotal: 0 })
    expect(signUps.daily.map((point) => point.value)).toEqual([1, 1, 2])
    expect(unconfirmed.total).toBe(1)
  })

  it('filters by group title', () => {
    const [active] = senderResult(
      list,
      request({
        query: {
          metrics: ['subscribers'],
          filters: [{ field: 'group', operator: 'equals', values: ['newsletter'] }],
        },
      })
    ).series
    expect(active.total).toBe(2)
  })

  it('breaks sign-ups down by status', () => {
    const { rows } = senderResult(
      list,
      request({ query: { metrics: ['newSubscribers'], dimension: 'status' }, rows: true })
    )
    expect(rows).toEqual([
      { key: 'active', values: [2] },
      { key: 'non-subscribed', values: [1] },
      { key: 'unsubscribed', values: [1] },
    ])
  })
})

describe('fetchSubscribers', () => {
  it('reads every page', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const page = Number(new URL(url).searchParams.get('page'))
      return new Response(
        JSON.stringify({ data: [subscriber(`2026-11-0${page}`, 'active')], meta: { last_page: 3 } })
      )
    })
    const subscribers = await fetchSubscribers('token', fetchImpl as unknown as typeof fetch)
    expect(subscribers).toHaveLength(3)
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('explains a rejected token', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 401 }))
    await expect(fetchSubscribers('bad', fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      'Sender.net rejected the API token'
    )
  })
})
