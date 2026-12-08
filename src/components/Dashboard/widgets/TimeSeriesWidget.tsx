import { Box, Typography } from '@mui/material'
import type { WidgetData } from '../../../graphql/analyticsTypes'
import { formatDate } from '../../Analytics/format'
import MetricChart from '../../Analytics/MetricChart'
import StatTile from './StatTile'

type TimeSeriesWidgetProps = {
  data: WidgetData
  color?: string
  flagAnomalies: boolean
}

const TimeSeriesWidget = ({ data, color, flagAnomalies }: TimeSeriesWidgetProps) => {
  const series = data.series[0]
  if (!series) return null
  const unusual = series.daily.filter((point) => point.anomaly)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 1.25,
        }}
      >
        <StatTile series={series} showSparkline={false} />
        {flagAnomalies && (
          <Box
            component="figure"
            aria-label="Unusual days"
            sx={{
              m: 0,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: '10px',
              px: 1.5,
              py: 1.25,
            }}
          >
            <Typography variant="caption" color="text.secondary" component="figcaption">
              Unusual days
            </Typography>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, lineHeight: 1.3 }}>
              {unusual.length}
            </Typography>
            <Typography variant="caption" sx={{ color: 'warning.main', fontWeight: 600 }}>
              {unusual.length ? unusual.map((point) => formatDate(point.date)).join(', ') : 'None'}
            </Typography>
          </Box>
        )}
      </Box>
      {flagAnomalies && (
        <Typography variant="caption" color="text.secondary">
          Orange dots are days more than 2 standard deviations from the 28-day average.
        </Typography>
      )}
      <MetricChart data={series.daily} label={series.label} format={series.format} color={color} />
    </Box>
  )
}

export default TimeSeriesWidget
