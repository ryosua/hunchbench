import { Box, Typography } from '@mui/material'
import type { MetricSeries } from '../../../graphql/analyticsTypes'
import { changeBetween, formatMetric, isLowerBetter } from '../../Analytics/format'
import MetricChart from '../../Analytics/MetricChart'

type StatTileProps = {
  series: MetricSeries
  color?: string
  showSparkline?: boolean
}

const StatTile = ({ series, color, showSparkline = true }: StatTileProps) => {
  const change = changeBetween(
    series.total,
    series.previousTotal,
    series.format,
    isLowerBetter(series.metric)
  )
  return (
    <Box
      component="figure"
      aria-label={series.label}
      sx={{
        m: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: '10px',
        px: 1.5,
        pt: 1.25,
        pb: showSparkline ? 0.5 : 1.25,
        minWidth: 0,
      }}
    >
      <Typography variant="caption" color="text.secondary" component="figcaption" noWrap>
        {series.label}
      </Typography>
      <Typography
        sx={{ fontSize: '1.375rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.3 }}
      >
        {formatMetric(series.total, series.format)}
      </Typography>
      {change && (
        <Typography
          variant="caption"
          sx={{ fontWeight: 600, color: change.good ? 'success.main' : 'error.main' }}
          title="Compared with the previous period of the same length"
        >
          {change.text}
          {isLowerBetter(series.metric) && change.direction !== 'flat'
            ? change.good
              ? ' (better)'
              : ' (worse)'
            : ''}
        </Typography>
      )}
      {showSparkline && series.daily.length > 1 && (
        <MetricChart
          data={series.daily}
          label={series.label}
          format={series.format}
          color={color}
          height={36}
          compact
        />
      )}
    </Box>
  )
}

export default StatTile
