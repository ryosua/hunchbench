import { useId } from 'react'
import { Box, useTheme } from '@mui/material'
import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { MetricFormat } from '../../graphql/analyticsTypes'
import { chartPalette, tooltipStyles } from './chartTheme'
import { formatDate, formatMetric } from './format'

export type ChartPoint = { date: string; value: number; anomaly?: boolean; mean?: number | null }

type MetricChartProps = {
  data: ChartPoint[]
  label: string
  format?: MetricFormat
  color?: string
  height?: number
  compact?: boolean
  target?: number | null
  projection?: { date: string; value: number } | null
}

type Row = {
  date: string
  value: number | null
  projected: number | null
  anomaly: boolean
  mean: number | null
}

const DAY_MS = 86_400_000

const datesBetween = (from: string, to: string) => {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  return Array.from({ length: Math.max(0, Math.round((end - start) / DAY_MS)) }, (_, index) =>
    new Date(start + (index + 1) * DAY_MS).toISOString().slice(0, 10)
  )
}

const rowsFor = (data: ChartPoint[], projection: MetricChartProps['projection']): Row[] => {
  const rows: Row[] = data.map((point) => ({
    date: point.date,
    value: point.value,
    projected: null,
    anomaly: Boolean(point.anomaly),
    mean: point.mean ?? null,
  }))
  const last = data[data.length - 1]
  if (!projection || !last || projection.date <= last.date) return rows
  const future = datesBetween(last.date, projection.date)
  rows[rows.length - 1].projected = last.value
  return [
    ...rows,
    ...future.map((date, index) => ({
      date,
      value: null,
      projected: last.value + ((projection.value - last.value) * (index + 1)) / future.length,
      anomaly: false,
      mean: null,
    })),
  ]
}

const MetricChart = ({
  data,
  label,
  format = 'count',
  color,
  height = 140,
  compact = false,
  target = null,
  projection = null,
}: MetricChartProps) => {
  const palette = chartPalette(useTheme())
  const gradientId = useId().replace(/:/g, '')
  const stroke = color ?? palette.primary.main
  const rows = rowsFor(data, projection)
  const tickColor = palette.text.secondary

  return (
    <Box sx={{ width: '100%', height }} role="img" aria-label={`${label} by day`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 6, right: compact ? 0 : 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={stroke} stopOpacity={0.24} />
              <stop offset="1" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          {!compact && (
            <XAxis
              dataKey="date"
              tickFormatter={formatDate}
              tick={{ fontSize: 11, fill: tickColor }}
              tickLine={false}
              axisLine={{ stroke: palette.divider }}
              minTickGap={24}
            />
          )}
          <YAxis
            hide={compact}
            width={44}
            tick={{ fontSize: 11, fill: tickColor }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatMetric(value, format)}
            domain={
              target === null ? [0, 'auto'] : [0, (max: number) => Math.max(max, target) * 1.1]
            }
          />
          {!compact && (
            <Tooltip
              labelFormatter={(value) => formatDate(String(value))}
              formatter={(value, name) => [
                formatMetric(Number(value), format),
                name === 'projected' ? 'Projected' : label,
              ]}
              {...tooltipStyles(palette)}
            />
          )}
          {target !== null && (
            <ReferenceLine
              y={target}
              stroke={palette.success.main}
              strokeDasharray="5 4"
              label={
                compact
                  ? undefined
                  : {
                      value: `Target ${formatMetric(target, format)}`,
                      position: 'insideTopRight',
                      fontSize: 11,
                      fill: palette.success.main,
                    }
              }
            />
          )}
          <Area
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
            connectNulls={false}
            dot={(props: { cx?: number; cy?: number; payload?: Row; index?: number }) =>
              props.payload?.anomaly ? (
                <circle
                  key={`anomaly-${props.index}`}
                  cx={props.cx}
                  cy={props.cy}
                  r={4.5}
                  fill={palette.warning.main}
                  stroke={palette.background.paper}
                  strokeWidth={2}
                />
              ) : (
                <g key={`dot-${props.index}`} />
              )
            }
          />
          {projection && (
            <Line
              type="linear"
              dataKey="projected"
              stroke={stroke}
              strokeDasharray="4 4"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  )
}

export default MetricChart
