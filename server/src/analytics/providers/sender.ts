import { createHash } from 'node:crypto'
import { createCache } from '../cache.js'
import { datesIn } from '../dates.js'
import { NotConfiguredError, ProviderAuthError } from '../sourceErrors.js'
import type { AnalyticsProvider, MetricResult, QueryFilter, RunRequest } from '../types.js'

const SUBSCRIBERS_URL = 'https://api.sender.net/v2/subscribers'
const PAGE_SIZE = 100
const CACHE_MS = 5 * 60 * 1000
const ACTIVE = 'active'
const UNCONFIRMED = 'non-subscribed'

export type SenderSubscriber = {
  created: string
  status: { email: string }
  subscriber_tags?: { id: string; title: string }[] | null
}

type SubscribersPage = { data: SenderSubscriber[]; meta: { last_page: number } }

export const fetchSubscribers = async (
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<SenderSubscriber[]> => {
  const fetchPage = async (page: number): Promise<SubscribersPage> => {
    const response = await fetchImpl(`${SUBSCRIBERS_URL}?page=${page}&limit=${PAGE_SIZE}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    })
    if (response.status === 401 || response.status === 403) {
      throw new ProviderAuthError('Sender.net rejected the API token. Replace it in Data sources.')
    }
    if (!response.ok)
      throw new Error(`Sender.net returned ${response.status} ${response.statusText}`)
    return (await response.json()) as SubscribersPage
  }

  const first = await fetchPage(1)
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.last_page - 1) }, (_, index) =>
      fetchPage(index + 2)
    )
  )
  return [first, ...rest].flatMap((page) => page.data)
}

const statusOf = (subscriber: SenderSubscriber) => subscriber.status?.email ?? 'unknown'

const groupsOf = (subscriber: SenderSubscriber) =>
  (subscriber.subscriber_tags ?? []).flatMap((tag) => [tag.id, tag.title])

const signUpDate = (subscriber: SenderSubscriber) => subscriber.created.slice(0, 10)

const fieldValues = (subscriber: SenderSubscriber, field: string) =>
  field === 'status' ? [statusOf(subscriber)] : field === 'group' ? groupsOf(subscriber) : []

const matches = (subscriber: SenderSubscriber, { field, operator, values }: QueryFilter) => {
  const candidates = fieldValues(subscriber, field).map((value) => value.toLowerCase())
  const wanted = values.map((value) => value.toLowerCase())
  return candidates.some((candidate) =>
    operator === 'contains'
      ? candidate.includes(wanted[0] ?? '')
      : operator === 'beginsWith'
        ? candidate.startsWith(wanted[0] ?? '')
        : wanted.includes(candidate)
  )
}

const hasStatusFilter = (filters: QueryFilter[]) =>
  filters.some((filter) => filter.field === 'status')

const forMetric = (metric: string, subscribers: SenderSubscriber[], filters: QueryFilter[]) => {
  if (hasStatusFilter(filters) || metric === 'newSubscribers') return subscribers
  if (metric === 'unconfirmed') return subscribers.filter((s) => statusOf(s) === UNCONFIRMED)
  return subscribers.filter((s) => statusOf(s) === ACTIVE)
}

const isCumulative = (metric: string) => metric !== 'newSubscribers'

const countOn = (subscribers: SenderSubscriber[], metric: string, from: string, to: string) =>
  subscribers.filter((subscriber) => {
    const date = signUpDate(subscriber)
    return date <= to && (isCumulative(metric) || date >= from)
  }).length

const keysFor = (subscriber: SenderSubscriber, dimension: string) =>
  dimension === 'group'
    ? (subscriber.subscriber_tags ?? []).map((tag) => tag.title)
    : [statusOf(subscriber)]

export const senderResult = (
  subscribers: SenderSubscriber[],
  request: RunRequest
): MetricResult => {
  const filters = request.query.filters ?? []
  const filtered = subscribers.filter((subscriber) => filters.every((f) => matches(subscriber, f)))
  const { range, previous, dailyFrom, query } = request
  const dates = datesIn({ startDate: dailyFrom, endDate: range.endDate })
  const firstMetric = query.metrics[0] ?? 'subscribers'
  const keyed = (metric: string) =>
    forMetric(metric, filtered, filters).filter(
      (subscriber) =>
        signUpDate(subscriber) <= range.endDate &&
        (isCumulative(metric) || signUpDate(subscriber) >= range.startDate)
    )
  const rowsFor = () => {
    if (!query.dimension) return []
    const dimension = query.dimension
    const counts = new Map<string, number[]>()
    query.metrics.forEach((metric, index) => {
      keyed(metric).forEach((subscriber) => {
        keysFor(subscriber, dimension).forEach((key) => {
          const values = counts.get(key) ?? query.metrics.map(() => 0)
          values[index] += 1
          counts.set(key, values)
        })
      })
    })
    return [...counts]
      .map(([key, values]) => ({ key, values }))
      .sort((a, b) => b.values[0] - a.values[0])
      .slice(0, query.limit ?? 10)
  }
  const rowsByDay = () => {
    if (!request.rowsByDay || !query.dimension) return []
    const dimension = query.dimension
    const counts = new Map<string, number>()
    forMetric('newSubscribers', filtered, filters)
      .filter((s) => signUpDate(s) >= range.startDate && signUpDate(s) <= range.endDate)
      .forEach((subscriber) =>
        keysFor(subscriber, dimension).forEach((key) => {
          const id = `${signUpDate(subscriber)}\u0000${key}`
          counts.set(id, (counts.get(id) ?? 0) + 1)
        })
      )
    return [...counts].map(([id, value]) => {
      const [date, key] = id.split('\u0000')
      return { date, key, value }
    })
  }
  return {
    series: query.metrics.map((metric) => {
      const pool = forMetric(metric, filtered, filters)
      return {
        metric,
        total: countOn(pool, metric, range.startDate, range.endDate),
        previousTotal: previous
          ? countOn(pool, metric, previous.startDate, previous.endDate)
          : null,
        daily: dates.map((date) => ({ date, value: countOn(pool, metric, date, date) })),
      }
    }),
    rows: request.rows ? rowsFor() : [],
    rowsByDay: firstMetric ? rowsByDay() : [],
  }
}

const cached = createCache(CACHE_MS)

const tokenOf = (secret: string | null) => {
  if (!secret) throw new NotConfiguredError('Add a Sender.net API token to this data source.')
  return secret
}

const subscribersFor = (token: string, refresh = false) =>
  cached(
    `sender:${createHash('sha256').update(token).digest('hex')}`,
    () => fetchSubscribers(token),
    refresh
  )

export const sender: AnalyticsProvider = {
  key: 'sender',
  label: 'Sender.net',
  description: 'Email list subscribers and sign-ups',
  configFields: [
    {
      key: 'groupId',
      label: 'Group (optional)',
      placeholder: 'Leave empty for the whole list',
      required: false,
      helperText: 'A Sender.net group ID or title, to follow one list only.',
    },
  ],
  secretField: {
    key: 'apiToken',
    label: 'API token',
    placeholder: 'Paste a Sender.net API token',
    required: true,
    helperText: 'Sender.net → Settings → API access tokens. Saved encrypted and never shown again.',
  },
  lagDays: 0,
  metrics: [
    { value: 'subscribers', label: 'Active subscribers' },
    { value: 'newSubscribers', label: 'New sign-ups' },
    { value: 'unconfirmed', label: 'Unconfirmed' },
  ],
  dimensions: [
    { value: 'status', label: 'Status' },
    { value: 'group', label: 'Group' },
  ],
  filterFields: [
    { value: 'status', label: 'Status' },
    { value: 'group', label: 'Group' },
  ],
  presets: [
    {
      key: 'emailList',
      title: 'Email list',
      type: 'statGroup',
      width: 6,
      query: { metrics: ['subscribers', 'unconfirmed', 'newSubscribers'] },
      flagAnomalies: false,
    },
    {
      key: 'newSignUps',
      title: 'New sign-ups',
      type: 'timeSeries',
      width: 6,
      query: { metrics: ['newSubscribers'] },
      flagAnomalies: false,
    },
  ],
  setupHint: async () =>
    'Daily numbers come from the sign-up dates of people on the list now, so someone who unsubscribed is counted under their current status.',
  describe: (config) => (config.groupId ? `Group ${config.groupId}` : 'Whole list'),
  testConnection: async ({ secret }) => {
    const subscribers = await subscribersFor(tokenOf(secret), true)
    const active = subscribers.filter((s) => statusOf(s) === ACTIVE).length
    return `Connected. ${active.toLocaleString('en-US')} active subscribers of ${subscribers.length.toLocaleString('en-US')}.`
  },
  run: async ({ config, secret }, request) => {
    const subscribers = await subscribersFor(tokenOf(secret))
    const groupFilter: QueryFilter[] = config.groupId
      ? [{ field: 'group', operator: 'equals', values: [config.groupId] }]
      : []
    return senderResult(subscribers, {
      ...request,
      query: { ...request.query, filters: [...groupFilter, ...(request.query.filters ?? [])] },
    })
  },
}
