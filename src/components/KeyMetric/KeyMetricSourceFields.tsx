import {
  Alert,
  Box,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  KeyMetricAggregation,
} from '../../graphql/analyticsTypes'
import QueryFields from '../Analytics/QueryFields'
import { RANGE_OPTIONS, type KeyMetricSource } from './keyMetric'

type KeyMetricSourceFieldsProps = {
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
  value: KeyMetricSource
  onChange: (value: KeyMetricSource) => void
}

const AGGREGATIONS: { value: KeyMetricAggregation; label: string; description: string }[] = [
  {
    value: 'total',
    label: 'Total over a period',
    description: 'For counts like sign-ups in the last 30 days',
  },
  {
    value: 'latest',
    label: 'Latest value',
    description: 'For snapshots like active subscribers now',
  },
]

const KeyMetricSourceFields = ({
  connections,
  providers,
  value,
  onChange,
}: KeyMetricSourceFieldsProps) => {
  const update = (patch: Partial<KeyMetricSource>) => onChange({ ...value, ...patch })

  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
      <Typography variant="subtitle2" component="legend" sx={{ mb: 0.5 }}>
        Live value
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
        Show the current number from a data source next to this key metric, on the canvas and the
        Dashboard. Leave it off for numbers you update by hand.
      </Typography>
      <FormControlLabel
        control={
          <Switch
            checked={value.enabled}
            onChange={(event) => update({ enabled: event.target.checked })}
          />
        }
        label="Show a live value from a data source"
      />
      {value.enabled &&
        (connections.length === 0 ? (
          <Alert severity="info" sx={{ mt: 1 }}>
            Connect a data source from the Dashboard first.
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1.5 }}>
            <QueryFields
              connections={connections}
              providers={providers}
              value={value.query}
              onChange={(query) => update({ query })}
              showDimension={false}
            />
            <Box>
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
                Show
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={value.aggregation}
                onChange={(_, aggregation: KeyMetricAggregation | null) =>
                  aggregation && update({ aggregation })
                }
                aria-label="Show"
                sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}
              >
                {AGGREGATIONS.map((option) => (
                  <ToggleButton
                    key={option.value}
                    value={option.value}
                    sx={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'left',
                      textTransform: 'none',
                      py: 1,
                    }}
                  >
                    <Typography variant="subtitle2" component="span">
                      {option.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="span">
                      {option.description}
                    </Typography>
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>
            {value.aggregation === 'total' && (
              <TextField
                select
                label="Period"
                value={value.rangeDays}
                onChange={(event) => update({ rangeDays: Number(event.target.value) })}
                fullWidth
              >
                {RANGE_OPTIONS.map((days) => (
                  <MenuItem key={days} value={days}>
                    Last {days} days
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Box>
        ))}
    </Box>
  )
}

export default KeyMetricSourceFields
