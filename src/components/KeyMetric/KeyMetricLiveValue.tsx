import { useQuery } from '@apollo/client/react'
import { Box, Typography } from '@mui/material'
import { GET_KEY_METRIC_VALUE } from '../../graphql/analytics'
import type { KeyMetricValue } from '../../graphql/analyticsTypes'
import type { AssumptionMetric } from '../../graphql/types'
import ProviderMark from '../Analytics/ProviderMark'
import { periodText } from './keyMetric'
import { sourceErrorMessage } from 'domains/core/errors/sourceErrorMessage'
import { toUserMessage } from 'domains/core/errors/userMessage'

type KeyMetricLiveValueProps = {
  assumptionId: string
  metric: AssumptionMetric
}

const captionSx = { fontSize: '0.6875rem', lineHeight: 1.4, color: 'text.secondary' }

const KeyMetricLiveValue = ({ assumptionId, metric }: KeyMetricLiveValueProps) => {
  const { data, loading, error } = useQuery<{ keyMetricValue: KeyMetricValue }>(
    GET_KEY_METRIC_VALUE,
    { variables: { assumptionId } }
  )
  const value = data?.keyMetricValue
  const period = periodText(metric.aggregation, metric.rangeDays)
  const failure = error
    ? toUserMessage(error, { action: 'load' }).message
    : value?.error
      ? sourceErrorMessage(value.error).message
      : undefined
  const missing = !loading && !failure && (!value || value.formatted === null)

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        mt: 0.75,
        px: 0.75,
        py: 0.5,
        borderRadius: '6px',
        bgcolor: 'background.paper',
        minWidth: 0,
      }}
    >
      <ProviderMark provider={metric.connection.provider} size={16} />
      {loading && !value ? (
        <Typography sx={captionSx}>Loading live value…</Typography>
      ) : failure ? (
        <Typography sx={captionSx} title={failure} noWrap>
          Live value unavailable
        </Typography>
      ) : missing ? (
        <Typography sx={captionSx}>No data yet</Typography>
      ) : (
        <Box
          sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}
          title={value?.asOf ? `As of ${value.asOf}` : undefined}
        >
          <Typography
            component="span"
            sx={{ fontWeight: 700, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums' }}
          >
            {value?.formatted}
          </Typography>
          <Typography component="span" sx={captionSx} noWrap>
            {value?.label} · {period}
          </Typography>
        </Box>
      )}
    </Box>
  )
}

export default KeyMetricLiveValue
