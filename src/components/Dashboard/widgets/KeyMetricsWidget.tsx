import { useQuery } from '@apollo/client/react'
import { Box, CircularProgress, Typography } from '@mui/material'
import { GET_KEY_METRICS } from '../../../graphql/analytics'
import type { KeyMetric, KeyMetricValue } from '../../../graphql/analyticsTypes'
import { tint } from '../../../theme/tokens'
import { changeBetween, isLowerBetter } from '../../Analytics/format'
import ProviderMark from '../../Analytics/ProviderMark'
import { periodText } from '../../KeyMetric/keyMetric'
import ErrorAlert from 'domains/core/components/ErrorAlert'
import { sourceErrorMessage } from 'domains/core/errors/sourceErrorMessage'

type KeyMetricsWidgetProps = {
  canvasId: string
  refresh: boolean
}

const captionSx = { fontSize: '0.75rem', color: 'text.secondary' }

const LiveReading = ({ value }: { value: KeyMetricValue }) => {
  if (value.error) {
    return (
      <Typography sx={captionSx} title={sourceErrorMessage(value.error).message}>
        Live value unavailable
      </Typography>
    )
  }
  if (value.formatted === null || value.value === null) {
    return <Typography sx={captionSx}>No data yet</Typography>
  }
  const change =
    value.aggregation === 'total'
      ? changeBetween(value.value, value.previousValue, value.format, isLowerBetter(value.metric))
      : null
  return (
    <Box sx={{ textAlign: { md: 'right' } }}>
      <Typography
        sx={{
          fontSize: '1.25rem',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          lineHeight: 1.2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value.formatted}
      </Typography>
      <Typography sx={captionSx} component="p">
        {value.label} · {periodText(value.aggregation, value.rangeDays)}
        {change && (
          <Box
            component="span"
            title="Compared with the previous period of the same length"
            sx={{ ml: 0.75, fontWeight: 600, color: change.good ? 'success.main' : 'error.main' }}
          >
            {change.text}
          </Box>
        )}
      </Typography>
    </Box>
  )
}

const KeyMetricsWidget = ({ canvasId, refresh }: KeyMetricsWidgetProps) => {
  const { data, loading, error } = useQuery<{ keyMetrics: KeyMetric[] }>(GET_KEY_METRICS, {
    variables: { canvasId, refresh },
    fetchPolicy: refresh ? 'network-only' : 'cache-and-network',
  })

  if (loading && !data) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 80 }}>
        <CircularProgress size={22} aria-label="Loading key metrics" />
      </Box>
    )
  }
  if (error) return <ErrorAlert error={error} label="Couldn't load the key metrics" action="load" />
  const metrics = data?.keyMetrics ?? []
  if (metrics.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No key metrics yet. Add assumptions to Key Metrics on the canvas to follow them here.
      </Typography>
    )
  }

  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {metrics.map((item) => (
        <Box
          component="li"
          key={item.assumption.id}
          aria-label={item.assumption.description}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '24px 1fr', md: '24px minmax(0, 1fr) auto' },
            alignItems: 'center',
            columnGap: 1.5,
            rowGap: 0.5,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-of-type': { borderBottom: 0 },
          }}
        >
          {item.provider ? (
            <Box title={item.providerLabel ?? undefined}>
              <ProviderMark provider={item.provider} size={22} />
            </Box>
          ) : (
            <Box
              aria-hidden
              sx={{ width: 22, height: 22, borderRadius: '6px', bgcolor: tint.neutral }}
            />
          )}
          <Typography
            variant="body2"
            sx={{ fontWeight: 600, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}
          >
            {item.assumption.description}
          </Typography>
          <Box sx={{ gridColumn: { xs: '2', md: 'auto' } }}>
            {item.value ? (
              <LiveReading value={item.value} />
            ) : (
              <Typography sx={captionSx}>Manual</Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export default KeyMetricsWidget
