import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  Evidence,
  EvidenceResult,
  WidgetData,
} from '../../graphql/analyticsTypes'
import type { TestCard } from '../../graphql/types'

export const gaProvider: AnalyticsProviderInfo = {
  key: 'googleAnalytics',
  label: 'Google Analytics 4',
  description: 'Traffic, events and conversions',
  configFields: [
    {
      key: 'propertyId',
      label: 'Property ID',
      placeholder: 'properties/123456789',
      required: true,
      helperText: 'GA4 Admin → Property details.',
    },
  ],
  secretField: null,
  metrics: [
    { value: 'activeUsers', label: 'Active users', format: 'count' },
    { value: 'eventCount', label: 'Event count', format: 'count' },
    { value: 'engagementRate', label: 'Engagement rate', format: 'percent' },
  ],
  dimensions: [
    { value: 'sessionSource', label: 'Session source', format: 'count' },
    { value: 'pagePath', label: 'Page path', format: 'count' },
  ],
  filterFields: [{ value: 'eventName', label: 'Event name', format: 'count' }],
  setupHint: 'Give Viewer access to: hunchbench@example.iam.gserviceaccount.com',
  lagDays: 1,
}

export const senderProvider: AnalyticsProviderInfo = {
  key: 'sender',
  label: 'Sender.net',
  description: 'Email list subscribers and sign-ups',
  configFields: [
    {
      key: 'groupId',
      label: 'Group (optional)',
      placeholder: 'Leave empty for the whole list',
      required: false,
      helperText: null,
    },
  ],
  secretField: {
    key: 'apiToken',
    label: 'API token',
    placeholder: 'Paste a Sender.net API token',
    required: true,
    helperText: 'Saved encrypted and never shown again.',
  },
  metrics: [{ value: 'subscribers', label: 'Active subscribers', format: 'count' }],
  dimensions: [{ value: 'status', label: 'Status', format: 'count' }],
  filterFields: [{ value: 'status', label: 'Status', format: 'count' }],
  setupHint: null,
  lagDays: 0,
}

export const providers = [gaProvider, senderProvider]

export const gaConnection: AnalyticsConnection = {
  id: 'conn-ga',
  ideaId: 'idea-1',
  provider: 'googleAnalytics',
  providerLabel: 'Google Analytics 4',
  name: 'example.com',
  description: 'properties/123',
  config: [{ key: 'propertyId', value: 'properties/123' }],
  hasSecret: false,
  lastCheckedAt: '2026-11-27T10:42:00.000Z',
  lastError: null,
  lastErrorKind: null,
  widgetCount: 2,
  evidenceCount: 1,
  keyMetricCount: 0,
}

export const senderConnection: AnalyticsConnection = {
  id: 'conn-sender',
  ideaId: 'idea-1',
  provider: 'sender',
  providerLabel: 'Sender.net',
  name: 'Email list',
  description: 'Whole list',
  config: [],
  hasSecret: true,
  lastCheckedAt: null,
  lastError: 'Sender.net rejected the API token. Replace it in Data sources.',
  lastErrorKind: 'credentials',
  widgetCount: 0,
  evidenceCount: 0,
  keyMetricCount: 1,
}

export const testCard: TestCard = {
  __typename: 'TestCard',
  id: 'card-1',
  description: 'Busy parents will join a waitlist',
  hypothesis: 'Busy parents want meal kits',
  method: 'Waitlist page',
  criteria: 'Sign-ups',
  successCriteria: '100 sign-ups by the due date',
  targetAudience: null,
  dueDate: '2026-12-06',
  cost: null,
  status: 'testing',
  position: 0,
  results: null,
  learning: null,
  assumptionId: 'assumption-1',
  notes: [],
}

export const signUpEvidence: Evidence = {
  id: 'evidence-1',
  testCardId: 'card-1',
  type: 'analytics',
  title: 'Waitlist sign-ups',
  position: 0,
  analytics: {
    connectionId: 'conn-ga',
    connection: {
      id: 'conn-ga',
      name: 'example.com',
      provider: 'googleAnalytics',
      providerLabel: 'Google Analytics 4',
    },
    query: {
      metrics: ['eventCount'],
      dimension: null,
      filters: [{ field: 'eventName', operator: 'equals', values: ['waitlist_signup'] }],
      limit: null,
    },
    startDate: '2026-11-03',
    endDate: null,
    rule: { kind: 'targetByDueDate', target: 100, minDays: 7 },
    externalUrl: null,
  },
}

export const signUpResult: EvidenceResult = {
  evidenceId: 'evidence-1',
  verdict: 'onTrackToValidate',
  headline: '62 so far, projected 108 by Dec 6 (target 100)',
  stats: [
    { label: 'So far', value: '62' },
    { label: 'Projected', value: '108' },
  ],
  target: 100,
  projection: 108,
  progress: 0.62,
  total: 62,
  format: 'count',
  error: null,
  window: { startDate: '2026-11-03', endDate: '2026-12-06' },
  dataEnd: '2026-11-26',
  daily: [
    { date: '2026-11-25', value: 30 },
    { date: '2026-11-26', value: 32 },
  ],
  fetchedAt: '2026-11-27T10:42:00.000Z',
}

export const statWidgetData: WidgetData = {
  widgetId: 'widget-visitors',
  error: null,
  range: { startDate: '2026-10-30', endDate: '2026-11-26' },
  previousRange: { startDate: '2026-10-02', endDate: '2026-10-29' },
  fetchedAt: '2026-11-27T10:42:00.000Z',
  columns: [
    { metric: 'activeUsers', label: 'Active users', format: 'count' },
    { metric: 'engagementRate', label: 'Engagement rate', format: 'percent' },
  ],
  series: [
    {
      metric: 'activeUsers',
      label: 'Active users',
      format: 'count',
      total: 3058,
      previousTotal: 1789,
      daily: [
        { date: '2026-11-25', value: 100, mean: null, anomaly: false },
        { date: '2026-11-26', value: 120, mean: null, anomaly: false },
      ],
    },
    {
      metric: 'engagementRate',
      label: 'Engagement rate',
      format: 'percent',
      total: 0.565,
      previousTotal: 0.535,
      daily: [],
    },
  ],
  rows: [],
}
