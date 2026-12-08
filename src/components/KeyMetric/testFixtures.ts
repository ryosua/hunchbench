import type { KeyMetricValue } from '../../graphql/analyticsTypes'
import type { Assumption, AssumptionMetric } from '../../graphql/types'

export const subscribersMetric: AssumptionMetric = {
  connectionId: 'conn-sender',
  connection: {
    id: 'conn-sender',
    name: 'Email list',
    provider: 'sender',
    providerLabel: 'Sender.net',
  },
  query: { metrics: ['subscribers'], filters: [] },
  aggregation: 'latest',
  rangeDays: 28,
}

export const keyMetricAssumption: Assumption = {
  id: 'assumption-km',
  description: 'Email signups = 8',
  status: 'NoEvidence',
  position: 0,
  canvasSectionId: 'section-metrics',
  testCards: [],
  notes: [],
  facts: [],
  metric: null,
}

export const tiedAssumption: Assumption = {
  ...keyMetricAssumption,
  metric: subscribersMetric,
}

export const subscribersValue: KeyMetricValue = {
  assumptionId: 'assumption-km',
  metric: 'subscribers',
  label: 'Active subscribers',
  format: 'count',
  aggregation: 'latest',
  rangeDays: 28,
  value: 412,
  formatted: '412',
  previousValue: 410,
  asOf: '2026-11-27',
  range: { startDate: '2026-11-21', endDate: '2026-11-27' },
  error: null,
  fetchedAt: '2026-11-27T12:00:00.000Z',
}
