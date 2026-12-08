import { googleAnalytics } from './providers/googleAnalytics.js'
import { searchConsole } from './providers/searchConsole.js'
import { sender } from './providers/sender.js'
import type { AnalyticsProvider, MetricFormat } from './types.js'

export const providers: AnalyticsProvider[] = [googleAnalytics, searchConsole, sender]

const byKey = new Map(providers.map((provider) => [provider.key, provider]))

export const providerFor = (key: string): AnalyticsProvider => {
  const provider = byKey.get(key)
  if (!provider) throw new Error(`Unknown analytics provider "${key}"`)
  return provider
}

export const isProviderKey = (key: string) => byKey.has(key)

export const metricLabel = (provider: AnalyticsProvider, metric: string) =>
  provider.metrics.find((option) => option.value === metric)?.label ?? metric

export const metricFormat = (provider: AnalyticsProvider, metric: string): MetricFormat =>
  provider.metrics.find((option) => option.value === metric)?.format ??
  (/rate$/i.test(metric) ? 'percent' : /duration/i.test(metric) ? 'duration' : 'count')
