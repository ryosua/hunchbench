import type { MetricFormat, VerdictRule } from '../../graphql/analyticsTypes'

export const formatMetric = (value: number, format: MetricFormat = 'count') => {
  if (format === 'percent') {
    return `${(value * 100).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`
  }
  if (format === 'decimal') {
    return value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  }
  if (format === 'duration') {
    return `${Math.floor(value / 60)}m ${Math.round(value % 60)}s`
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: Math.abs(value) < 10 ? 1 : 0 })
}

export type Change = { text: string; direction: 'up' | 'down' | 'flat'; good: boolean }

export const changeBetween = (
  current: number,
  previous: number | null,
  format: MetricFormat,
  lowerIsBetter = false
): Change | null => {
  if (previous === null) return null
  const diff = current - previous
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat'
  const good = direction === 'flat' ? true : (direction === 'up') !== lowerIsBetter
  const arrow = direction === 'up' ? '▲' : direction === 'down' ? '▼' : '■'
  if (format === 'percent') {
    const points = Math.abs(diff * 100).toLocaleString('en-US', { maximumFractionDigits: 1 })
    return { text: `${arrow} ${points} pt`, direction, good }
  }
  if (format === 'decimal') {
    return { text: `${arrow} ${formatMetric(Math.abs(diff), 'decimal')}`, direction, good }
  }
  if (previous === 0) {
    return { text: diff === 0 ? '■ no change' : `${arrow} new`, direction, good }
  }
  const percent = Math.abs(diff / previous) * 100
  return {
    text: `${arrow} ${percent.toLocaleString('en-US', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`,
    direction,
    good,
  }
}

export const isLowerBetter = (metric: string) => metric === 'position'

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })

export const formatDate = shortDate

export const formatRange = ({ startDate, endDate }: { startDate: string; endDate: string }) =>
  `${shortDate(startDate)} – ${shortDate(endDate)}`

const matchText = (rule: VerdictRule) => (rule.match === 'contains' ? ' (contains)' : '')

export const describeRule = (rule: VerdictRule | null) => {
  if (!rule) return 'No rule. Shown for context.'
  switch (rule.kind) {
    case 'targetByDueDate':
      return `Reach ${rule.target ?? 0} by the end date, judged after ${rule.minDays ?? 0} days`
    case 'atLeast':
      return `At least ${rule.value ?? 0}`
    case 'atMost':
      return `At most ${rule.value ?? 0}`
    case 'shareOf':
      return `${(rule.keys ?? []).join(' + ')}${matchText(rule)} at least ${Math.round((rule.atLeast ?? 0) * 100)}% of ${rule.minSample ?? 0}+`
    case 'topRank':
      return `${rule.key}${matchText(rule)} in the top ${rule.withinTop ?? 0}`
    case 'beats':
      return `${rule.key}${matchText(rule)} beats ${rule.otherKey} in a complete week`
  }
}
