import type { MetricFormat } from './types.js'

export const formatCount = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: value < 10 ? 1 : 0 })

export const formatPercent = (value: number, digits = 0) =>
  `${(value * 100).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`

export const formatDecimal = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 })

export const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${Math.round(seconds % 60)}s`
}

export const formatMetric = (value: number, format: MetricFormat = 'count') => {
  if (format === 'percent') return formatPercent(value, 1)
  if (format === 'decimal') return formatDecimal(value)
  if (format === 'duration') return formatDuration(value)
  return formatCount(value)
}
