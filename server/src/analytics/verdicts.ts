import { addDays, daysBetween, mondayOf, shortDate, weeksIn } from './dates.js'
import { formatCount, formatPercent } from './format.js'
import type {
  DateRange,
  Evaluation,
  KeyMatch,
  MetricResult,
  ResultRow,
  Verdict,
  VerdictRule,
} from './types.js'

export type EvaluationContext = {
  window: DateRange
  dataEnd: string
  format: (value: number) => string
}

const normal = (value: string) => value.trim().toLowerCase()

const keyMatches = (rowKey: string, key: string, match: KeyMatch = 'exact') =>
  match === 'contains' ? normal(rowKey).includes(normal(key)) : normal(rowKey) === normal(key)

const mergeMatching = (rows: ResultRow[], key: string, match: KeyMatch = 'exact'): ResultRow[] => {
  if (match === 'exact') return rows
  const matching = rows.filter((row) => keyMatches(row.key, key, match))
  if (matching.length === 0) return rows
  const merged = { key, values: [matching.reduce((sum, row) => sum + (row.values[0] ?? 0), 0)] }
  return [...rows.filter((row) => !keyMatches(row.key, key, match)), merged]
}

const evaluation = (
  verdict: Verdict | null,
  headline: string,
  stats: Evaluation['stats'] = [],
  extra: Partial<Pick<Evaluation, 'target' | 'projection'>> = {}
): Evaluation => ({
  verdict,
  headline,
  stats,
  target: extra.target ?? null,
  projection: extra.projection ?? null,
})

const totalOf = (result: MetricResult) => result.series[0]?.total ?? 0

const daysSoFar = ({ window, dataEnd }: EvaluationContext) =>
  Math.max(0, daysBetween(window.startDate, dataEnd) + 1)

const hasEnded = ({ window, dataEnd }: EvaluationContext) => dataEnd >= window.endDate

const sortedRows = (rows: ResultRow[]) =>
  [...rows].sort((a, b) => (b.values[0] ?? 0) - (a.values[0] ?? 0))

const targetByDueDate = (
  rule: Extract<VerdictRule, { kind: 'targetByDueDate' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const total = totalOf(result)
  const elapsed = daysSoFar(context)
  const planned = daysBetween(context.window.startDate, context.window.endDate) + 1
  const perDay = elapsed > 0 ? total / elapsed : 0
  const ended = hasEnded(context)
  const projected = ended ? total : Math.round(perDay * planned)
  const stats = [
    { label: 'So far', value: context.format(total) },
    { label: 'Per day', value: formatCount(perDay) },
    { label: ended ? 'Final' : 'Projected', value: context.format(projected) },
    { label: 'Target', value: context.format(rule.target) },
  ]
  const extra = { target: rule.target, projection: projected }
  const due = shortDate(context.window.endDate)
  if (!ended && elapsed < rule.minDays) {
    return evaluation(
      'notEnoughData',
      `${context.format(total)} so far. A projection needs ${rule.minDays} days of data, ${elapsed} so far.`,
      stats,
      extra
    )
  }
  const headline = ended
    ? `${context.format(total)} by ${due} (target ${context.format(rule.target)})`
    : `${context.format(total)} so far, projected ${context.format(projected)} by ${due} (target ${context.format(rule.target)})`
  return evaluation(
    projected >= rule.target ? 'onTrackToValidate' : 'onTrackToInvalidate',
    headline,
    stats,
    extra
  )
}

const atLeast = (
  rule: Extract<VerdictRule, { kind: 'atLeast' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const total = totalOf(result)
  const stats = [
    { label: 'So far', value: context.format(total) },
    { label: 'Needs at least', value: context.format(rule.value) },
  ]
  const headline = `${context.format(total)} of at least ${context.format(rule.value)}`
  if (total >= rule.value)
    return evaluation('onTrackToValidate', headline, stats, { target: rule.value })
  if (hasEnded(context)) {
    return evaluation('onTrackToInvalidate', `${headline}, and the window has ended`, stats, {
      target: rule.value,
    })
  }
  if (rule.minSample !== undefined && total < rule.minSample) {
    return evaluation('notEnoughData', headline, stats, { target: rule.value })
  }
  return evaluation('inconclusive', `${headline}, window still open`, stats, { target: rule.value })
}

const atMost = (
  rule: Extract<VerdictRule, { kind: 'atMost' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const total = totalOf(result)
  const stats = [
    { label: 'So far', value: context.format(total) },
    { label: 'Needs at most', value: context.format(rule.value) },
  ]
  const headline = `${context.format(total)}, limit ${context.format(rule.value)}`
  if (total > rule.value) {
    return evaluation('onTrackToInvalidate', `${headline}: over the limit`, stats, {
      target: rule.value,
    })
  }
  if (hasEnded(context)) {
    if (rule.minSample !== undefined && total < rule.minSample) {
      return evaluation('notEnoughData', headline, stats, { target: rule.value })
    }
    return evaluation('onTrackToValidate', `${headline}: stayed under`, stats, {
      target: rule.value,
    })
  }
  return evaluation('notEnoughData', `${headline}, window still open`, stats, {
    target: rule.value,
  })
}

const shareOf = (
  rule: Extract<VerdictRule, { kind: 'shareOf' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const rows = sortedRows(result.rows)
  const isMatch = (row: ResultRow) => rule.keys.some((key) => keyMatches(row.key, key, rule.match))
  const total = rows.reduce((sum, row) => sum + (row.values[0] ?? 0), 0)
  const combined = rows.filter(isMatch).reduce((sum, row) => sum + (row.values[0] ?? 0), 0)
  const topOther = rows.find((row) => !isMatch(row))
  const share = total > 0 ? combined / total : 0
  const label = rule.keys.join(' + ')
  const stats = [
    { label: 'Share', value: formatPercent(share) },
    { label: label, value: context.format(combined) },
    { label: 'Total', value: context.format(total) },
    ...(topOther
      ? [{ label: `Top other: ${topOther.key}`, value: context.format(topOther.values[0] ?? 0) }]
      : []),
  ]
  const headline = `${label}: ${formatPercent(share)} of ${context.format(total)} (needs ${formatPercent(rule.atLeast)})`
  if (total < rule.minSample) {
    return evaluation(
      'notEnoughData',
      `${context.format(total)} of ${context.format(rule.minSample)} needed before judging`,
      stats
    )
  }
  if (topOther && (topOther.values[0] ?? 0) > combined) {
    return evaluation('onTrackToInvalidate', `${headline}. "${topOther.key}" is ahead.`, stats)
  }
  if (share >= rule.atLeast) return evaluation('onTrackToValidate', headline, stats)
  return evaluation('inconclusive', headline, stats)
}

const topRank = (
  rule: Extract<VerdictRule, { kind: 'topRank' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const rows = sortedRows(mergeMatching(result.rows, rule.key, rule.match))
  const index = rows.findIndex((row) => keyMatches(row.key, rule.key))
  const rank = index >= 0 ? index + 1 : null
  const value = index >= 0 ? (rows[index].values[0] ?? 0) : 0
  const stats = [
    { label: 'Rank', value: rank ? `#${rank} of ${rows.length}` : 'Not ranked' },
    { label: rule.key, value: context.format(value) },
    ...(rows[0]
      ? [{ label: `Leader: ${rows[0].key}`, value: context.format(rows[0].values[0] ?? 0) }]
      : []),
  ]
  const elapsed = daysSoFar(context)
  if (elapsed < rule.minDays) {
    return evaluation(
      'notEnoughData',
      `${elapsed} of ${rule.minDays} days of data before judging`,
      stats
    )
  }
  const headline = rank
    ? `"${rule.key}" ranks #${rank} of ${rows.length} (needs top ${rule.withinTop})`
    : `"${rule.key}" does not appear yet (needs top ${rule.withinTop})`
  return evaluation(
    rank !== null && rank <= rule.withinTop ? 'onTrackToValidate' : 'onTrackToInvalidate',
    headline,
    stats
  )
}

const beats = (
  rule: Extract<VerdictRule, { kind: 'beats' }>,
  result: MetricResult,
  context: EvaluationContext
) => {
  const weeks = weeksIn({ startDate: context.window.startDate, endDate: context.dataEnd })
  const totals = weeks.map(({ monday, complete }) => {
    const inWeek = result.rowsByDay.filter((row) => mondayOf(row.date) === monday)
    const sum = (key: string) =>
      inWeek
        .filter((row) => keyMatches(row.key, key, rule.match))
        .reduce((total, row) => total + row.value, 0)
    return { monday, complete, key: sum(rule.key), other: sum(rule.otherKey) }
  })
  const complete = totals.filter((week) => week.complete)
  const winning = complete.find((week) => week.key > 0 && week.key >= week.other)
  const keyTotal = totals.reduce((sum, week) => sum + week.key, 0)
  const otherTotal = totals.reduce((sum, week) => sum + week.other, 0)
  const stats = [
    { label: rule.key, value: context.format(keyTotal) },
    { label: rule.otherKey, value: context.format(otherTotal) },
    { label: 'Complete weeks', value: String(complete.length) },
  ]
  if (winning) {
    return evaluation(
      'onTrackToValidate',
      `"${rule.key}" beat "${rule.otherKey}" in the week of ${shortDate(winning.monday)} (${context.format(winning.key)} vs ${context.format(winning.other)})`,
      stats
    )
  }
  if (hasEnded(context)) {
    return evaluation(
      'onTrackToInvalidate',
      `"${rule.key}" did not beat "${rule.otherKey}" in any complete week`,
      stats
    )
  }
  if (complete.length < rule.minCompleteWeeks) {
    return evaluation(
      'notEnoughData',
      `${complete.length} of ${rule.minCompleteWeeks} complete weeks so far`,
      stats
    )
  }
  return evaluation(
    'inconclusive',
    `"${rule.key}" has not beaten "${rule.otherKey}" in a complete week yet`,
    stats
  )
}

export const evaluateRule = (
  rule: VerdictRule,
  result: MetricResult,
  context: EvaluationContext
): Evaluation => {
  switch (rule.kind) {
    case 'targetByDueDate':
      return targetByDueDate(rule, result, context)
    case 'atLeast':
      return atLeast(rule, result, context)
    case 'atMost':
      return atMost(rule, result, context)
    case 'shareOf':
      return shareOf(rule, result, context)
    case 'topRank':
      return topRank(rule, result, context)
    case 'beats':
      return beats(rule, result, context)
  }
}

export const describeContext = (
  result: MetricResult,
  context: EvaluationContext,
  label?: string
): Evaluation => {
  const series = result.series[0]
  if (!series) return evaluation(null, 'No data yet')
  const change =
    series.previousTotal && series.previousTotal > 0
      ? ` · ${series.total >= series.previousTotal ? '▲' : '▼'} ${formatPercent(Math.abs(series.total / series.previousTotal - 1))} vs the previous period`
      : ''
  return evaluation(
    null,
    `${context.format(series.total)} ${(label ?? series.metric).toLowerCase()}${change}`,
    [{ label: 'Total', value: context.format(series.total) }]
  )
}

export const combineVerdicts = (verdicts: (Verdict | null)[]): Verdict | null => {
  const judged = verdicts.filter((verdict): verdict is Verdict => verdict !== null)
  if (judged.length === 0) return null
  const decided = judged.filter((verdict) => verdict !== 'notEnoughData')
  if (decided.length === 0) return 'notEnoughData'
  if (decided.every((verdict) => verdict === decided[0])) return decided[0]
  return 'inconclusive'
}

export const evidenceWindowEnd = (
  endDate: string | null,
  dueDate: string | null,
  latest: string
): string => endDate ?? dueDate ?? latest

export const dataEndFor = (window: DateRange, latest: string) =>
  window.endDate < latest
    ? window.endDate
    : latest < window.startDate
      ? addDays(window.startDate, -1)
      : latest
