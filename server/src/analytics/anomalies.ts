import type { AnomalyPoint, DailyPoint } from './types.js'

export const ANOMALY_HISTORY_DAYS = 28
const STANDARD_DEVIATIONS = 2

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

const standardDeviation = (values: number[]) => {
  const average = mean(values)
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)))
}

export const flagAnomalies = (points: DailyPoint[], fromDate: string): AnomalyPoint[] =>
  points.flatMap((point, index): AnomalyPoint[] => {
    if (point.date < fromDate) return []
    const trailing = points
      .slice(Math.max(0, index - ANOMALY_HISTORY_DAYS), index)
      .map((p) => p.value)
    if (trailing.length < ANOMALY_HISTORY_DAYS) return [{ ...point, mean: null, anomaly: false }]
    const average = mean(trailing)
    const anomaly =
      Math.abs(point.value - average) > STANDARD_DEVIATIONS * standardDeviation(trailing)
    return [{ ...point, mean: Math.round(average), anomaly }]
  })
