import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  FieldOption,
  FilterOperator,
  QueryFilter,
} from '../../graphql/analyticsTypes'
import ProviderMark from './ProviderMark'
import { providerOf, type QueryValue } from './queryHelpers'

type QueryFieldsProps = {
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
  value: QueryValue
  onChange: (value: QueryValue) => void
  multipleMetrics?: boolean
  showDimension?: boolean
  dimensionRequired?: boolean
}

const OPERATORS: { value: FilterOperator; label: string }[] = [
  { value: 'equals', label: 'equals' },
  { value: 'contains', label: 'contains' },
  { value: 'beginsWith', label: 'begins with' },
  { value: 'inList', label: 'is one of' },
]

const labelFor = (options: FieldOption[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value

const valueIn = (options: FieldOption[]) => (option: string | FieldOption) => {
  if (typeof option !== 'string') return option.value
  const text = option.trim()
  return (
    options.find((candidate) => candidate.label.toLowerCase() === text.toLowerCase())?.value ?? text
  )
}

const valueOf = (option: string | FieldOption) =>
  typeof option === 'string' ? option.trim() : option.value

const optionText = (options: FieldOption[]) => (option: string | FieldOption) =>
  typeof option === 'string' ? labelFor(options, option) : option.label

const QueryFields = ({
  connections,
  providers,
  value,
  onChange,
  multipleMetrics = false,
  showDimension = true,
  dimensionRequired = false,
}: QueryFieldsProps) => {
  const provider = providerOf(connections, providers, value.connectionId)
  const metrics = provider?.metrics ?? []
  const dimensions = provider?.dimensions ?? []
  const filterFields = provider?.filterFields ?? []
  const update = (patch: Partial<QueryValue>) => onChange({ ...value, ...patch })
  const updateFilter = (index: number, patch: Partial<QueryFilter>) =>
    update({
      filters: value.filters.map((filter, i) => (i === index ? { ...filter, ...patch } : filter)),
    })

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        select
        label="Data source"
        value={value.connectionId}
        onChange={(event) =>
          onChange({ connectionId: event.target.value, metrics: [], dimension: '', filters: [] })
        }
        fullWidth
      >
        {connections.map((connection) => (
          <MenuItem key={connection.id} value={connection.id}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ProviderMark provider={connection.provider} size={20} />
              {connection.providerLabel} · {connection.name}
            </Box>
          </MenuItem>
        ))}
      </TextField>

      {provider && (
        <>
          {multipleMetrics ? (
            <Autocomplete
              multiple
              freeSolo
              options={metrics}
              value={value.metrics}
              getOptionLabel={optionText(metrics)}
              isOptionEqualToValue={(option, selected) => valueOf(option) === valueOf(selected)}
              onChange={(_, selected) =>
                update({ metrics: selected.map(valueIn(metrics)).filter(Boolean) })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Metrics"
                  helperText={`Pick from the list or type any ${provider.label} metric name, then press Enter`}
                />
              )}
            />
          ) : (
            <Autocomplete
              freeSolo
              autoSelect
              options={metrics}
              value={value.metrics[0] ?? ''}
              getOptionLabel={optionText(metrics)}
              isOptionEqualToValue={(option, selected) => valueOf(option) === valueOf(selected)}
              onChange={(_, selected) =>
                update({ metrics: selected ? [valueIn(metrics)(selected)] : [] })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Metric"
                  helperText={`Pick from the list or type any ${provider.label} metric name`}
                />
              )}
            />
          )}

          {showDimension && (
            <Autocomplete
              freeSolo
              autoSelect
              options={dimensions}
              value={value.dimension}
              getOptionLabel={optionText(dimensions)}
              isOptionEqualToValue={(option, selected) => valueOf(option) === valueOf(selected)}
              onChange={(_, selected) =>
                update({ dimension: selected ? valueIn(dimensions)(selected) : '' })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={dimensionRequired ? 'Break down by' : 'Break down by (optional)'}
                  helperText="Rows are ranked by the first metric"
                />
              )}
            />
          )}

          <Box>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
              Filters
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {value.filters.map((filter, index) => (
                <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                  <Autocomplete
                    freeSolo
                    autoSelect
                    options={filterFields}
                    value={filter.field}
                    getOptionLabel={optionText(filterFields)}
                    onChange={(_, selected) =>
                      updateFilter(index, {
                        field: selected ? valueIn(filterFields)(selected) : '',
                      })
                    }
                    sx={{ flex: 1.2 }}
                    renderInput={(params) => (
                      <TextField {...params} size="small" label={`Filter ${index + 1} field`} />
                    )}
                  />
                  <TextField
                    select
                    size="small"
                    label="Operator"
                    value={filter.operator}
                    onChange={(event) =>
                      updateFilter(index, { operator: event.target.value as FilterOperator })
                    }
                    sx={{ flex: 0.8 }}
                  >
                    {OPERATORS.map((operator) => (
                      <MenuItem key={operator.value} value={operator.value}>
                        {operator.label}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    label={filter.operator === 'inList' ? 'Values, comma separated' : 'Value'}
                    value={filter.values.join(', ')}
                    onChange={(event) =>
                      updateFilter(index, {
                        values:
                          filter.operator === 'inList'
                            ? event.target.value.split(',').map((part) => part.trimStart())
                            : [event.target.value],
                      })
                    }
                    sx={{ flex: 1.2 }}
                  />
                  <IconButton
                    aria-label={`Remove filter ${index + 1}`}
                    size="small"
                    onClick={() => update({ filters: value.filters.filter((_, i) => i !== index) })}
                    sx={{ mt: 0.5 }}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
            </Box>
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() =>
                update({
                  filters: [...value.filters, { field: '', operator: 'equals', values: [''] }],
                })
              }
              sx={{ mt: 0.5 }}
            >
              Add filter
            </Button>
          </Box>
        </>
      )}
    </Box>
  )
}

export default QueryFields
