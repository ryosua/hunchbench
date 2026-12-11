import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import {
  Alert,
  Box,
  FormControlLabel,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'
import {
  ADD_DASHBOARD_WIDGET,
  GET_DASHBOARD,
  UPDATE_DASHBOARD_WIDGET,
} from '../../graphql/analytics'
import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  DashboardWidget,
  DashboardWidgetInput,
  WidgetType,
} from '../../graphql/analyticsTypes'
import QueryFields from '../Analytics/QueryFields'
import {
  cleanFilters,
  providerOf,
  toQueryFilterInput,
  type QueryValue,
} from '../Analytics/queryHelpers'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type WidgetDialogProps = {
  open: boolean
  onClose: () => void
  ideaId: string
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
  widget?: DashboardWidget
  hasActiveTests: boolean
  hasKeyMetrics?: boolean
}

const TYPES: { value: WidgetType; label: string; description: string }[] = [
  { value: 'statGroup', label: 'Stat group', description: 'Totals vs the previous period' },
  { value: 'timeSeries', label: 'Time series', description: 'One metric by day' },
  { value: 'topList', label: 'Top list', description: 'Top rows for a dimension' },
  {
    value: 'activeTests',
    label: 'Active tests',
    description: 'Cards in Testing and their verdicts',
  },
  {
    value: 'keyMetrics',
    label: 'Key metrics',
    description: 'Key Metrics from the canvas, live or manual',
  },
]

const CANVAS_TYPES: WidgetType[] = ['activeTests', 'keyMetrics']

const CANVAS_TITLES: Partial<Record<WidgetType, string>> = {
  activeTests: 'Active tests',
  keyMetrics: 'Key metrics',
}

const initialQuery = (
  widget: DashboardWidget | undefined,
  connections: AnalyticsConnection[]
): QueryValue => ({
  connectionId: widget?.connectionId ?? connections[0]?.id ?? '',
  metrics: widget?.query?.metrics ?? [],
  dimension: widget?.query?.dimension ?? '',
  filters: (widget?.query?.filters ?? []).map(toQueryFilterInput),
})

const WidgetForm = ({
  onClose,
  ideaId,
  connections,
  providers,
  widget,
  hasActiveTests,
  hasKeyMetrics = false,
}: Omit<WidgetDialogProps, 'open'>) => {
  const [type, setType] = useState<WidgetType>(widget?.type ?? 'statGroup')
  const [title, setTitle] = useState(widget?.title ?? '')
  const [width, setWidth] = useState(widget?.width ?? 6)
  const [flagAnomalies, setFlagAnomalies] = useState(widget?.flagAnomalies ?? false)
  const [query, setQuery] = useState<QueryValue>(() => initialQuery(widget, connections))
  const options = {
    refetchQueries: [{ query: GET_DASHBOARD, variables: { ideaId } }],
    awaitRefetchQueries: true,
  }
  const [addWidget, { loading: adding, error: addError }] = useMutation(
    ADD_DASHBOARD_WIDGET,
    options
  )
  const [updateWidget, { loading: updating, error: updateError }] = useMutation(
    UPDATE_DASHBOARD_WIDGET,
    options
  )
  const provider = providerOf(connections, providers, query.connectionId)
  const isActiveTests = CANVAS_TYPES.includes(type)
  const defaultTitle = isActiveTests
    ? (CANVAS_TITLES[type] ?? '')
    : (provider?.metrics.find((option) => option.value === query.metrics[0])?.label ??
      query.metrics[0] ??
      '')
  const invalid =
    !isActiveTests &&
    (!query.connectionId || query.metrics.length === 0 || (type === 'topList' && !query.dimension))

  const handleSave = async () => {
    const input: DashboardWidgetInput = {
      type,
      title: title.trim() || defaultTitle,
      width,
      connectionId: isActiveTests ? null : query.connectionId,
      query: isActiveTests
        ? null
        : {
            metrics: type === 'timeSeries' ? query.metrics.slice(0, 1) : query.metrics,
            dimension: type === 'topList' ? query.dimension || null : null,
            filters: cleanFilters(query.filters),
            limit: type === 'topList' ? 10 : null,
          },
      flagAnomalies: type === 'timeSeries' && flagAnomalies,
    }
    try {
      if (widget) {
        await updateWidget({ variables: { id: widget.id, input } })
      } else {
        await addWidget({ variables: { ideaId, input } })
      }
      onClose()
    } catch {
      return
    }
  }

  const error = addError ?? updateError
  const taken: Partial<Record<WidgetType, boolean>> = {
    activeTests: hasActiveTests,
    keyMetrics: hasKeyMetrics,
  }
  const availableTypes = TYPES.filter(
    (option) => !taken[option.value] || widget?.type === option.value
  )

  return (
    <Dialog
      open
      onClose={onClose}
      title={widget ? 'Edit widget' : 'Add widget'}
      confirmText={widget ? 'Save' : 'Add widget'}
      onConfirm={handleSave}
      confirmDisabled={invalid}
      loading={adding || updating}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <Box>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
            Widget type
          </Typography>
          <ToggleButtonGroup
            exclusive
            value={type}
            onChange={(_, value: WidgetType | null) => value && setType(value)}
            aria-label="Widget type"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: `repeat(${Math.min(availableTypes.length, 3)}, 1fr)`,
              },
              gap: 1,
              '& .MuiToggleButtonGroup-grouped': {
                m: 0,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '8px',
              },
            }}
          >
            {availableTypes.map((option) => (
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
        {!isActiveTests &&
          (connections.length === 0 ? (
            <Alert severity="info">Add a data source first.</Alert>
          ) : (
            <QueryFields
              connections={connections}
              providers={providers}
              value={query}
              onChange={setQuery}
              multipleMetrics={type !== 'timeSeries'}
              showDimension={type === 'topList'}
              dimensionRequired
            />
          ))}
        {type === 'timeSeries' && (
          <FormControlLabel
            control={
              <Switch
                checked={flagAnomalies}
                onChange={(event) => setFlagAnomalies(event.target.checked)}
              />
            }
            label="Flag unusual days (more than 2 standard deviations from the 28-day average)"
          />
        )}
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <TextField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={defaultTitle || 'Widget title'}
            sx={{ flex: 1 }}
          />
          <ToggleButtonGroup
            exclusive
            value={width <= 6 ? 6 : 12}
            onChange={(_, value: number | null) => value && setWidth(value)}
            aria-label="Width"
            sx={{ mt: 0.5 }}
          >
            <ToggleButton value={6}>Half</ToggleButton>
            <ToggleButton value={12}>Full</ToggleButton>
          </ToggleButtonGroup>
        </Box>
        <ErrorAlert error={error} action="save" />
      </Box>
    </Dialog>
  )
}

const WidgetDialog = ({ open, ...props }: WidgetDialogProps) =>
  open ? <WidgetForm key={props.widget?.id ?? 'new'} {...props} /> : null

export default WidgetDialog
