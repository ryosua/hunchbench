import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { Box, CircularProgress, TextField } from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'
import {
  CLEAR_ASSUMPTION_METRIC,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_KEY_METRIC_VALUE,
  GET_KEY_METRICS,
  SET_ASSUMPTION_METRIC,
} from '../../graphql/analytics'
import type { AnalyticsConnection, AnalyticsProviderInfo } from '../../graphql/analyticsTypes'
import { UPDATE_ASSUMPTION } from '../../graphql/mutations'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import type { Assumption } from '../../graphql/types'
import KeyMetricSourceFields from './KeyMetricSourceFields'
import { isSourceComplete, metricInput, sourceFrom, type KeyMetricSource } from './keyMetric'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type EditKeyMetricDialogProps = {
  assumption: Assumption
  ideaId: string
  canvasId: string
  onClose: () => void
}

type KeyMetricFormProps = EditKeyMetricDialogProps & {
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
}

const KeyMetricForm = ({
  assumption,
  canvasId,
  onClose,
  connections,
  providers,
}: KeyMetricFormProps) => {
  const [description, setDescription] = useState(assumption.description)
  const [source, setSource] = useState<KeyMetricSource>(() =>
    sourceFrom(assumption.metric, connections)
  )
  const refetch = {
    refetchQueries: [
      { query: GET_CANVAS_DATA, variables: { id: canvasId } },
      { query: GET_KEY_METRICS, variables: { canvasId } },
    ],
    awaitRefetchQueries: true,
  }
  const [updateAssumption, updateState] = useMutation(UPDATE_ASSUMPTION, refetch)
  const [setMetric, setState] = useMutation(SET_ASSUMPTION_METRIC, {
    ...refetch,
    refetchQueries: [
      ...refetch.refetchQueries,
      { query: GET_KEY_METRIC_VALUE, variables: { assumptionId: assumption.id } },
    ],
  })
  const [clearMetric, clearState] = useMutation(CLEAR_ASSUMPTION_METRIC, refetch)

  const trimmed = description.trim()
  const loading = updateState.loading || setState.loading || clearState.loading
  const error = updateState.error ?? setState.error ?? clearState.error
  const canSave = Boolean(trimmed) && isSourceComplete(source)
  const sourceChanged =
    JSON.stringify(metricInput(source)) !==
    JSON.stringify(metricInput(sourceFrom(assumption.metric, connections)))
  const canSetSource =
    source.enabled && connections.length > 0 && (!assumption.metric || sourceChanged)

  const handleSave = async () => {
    try {
      if (trimmed !== assumption.description) {
        await updateAssumption({
          variables: { id: assumption.id, input: { description: trimmed } },
        })
      }
      if (canSetSource) {
        await setMetric({
          variables: { assumptionId: assumption.id, input: metricInput(source) },
        })
      } else if (!source.enabled && assumption.metric) {
        await clearMetric({ variables: { assumptionId: assumption.id } })
      }
      onClose()
    } catch {
      return
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit key metric"
      confirmText="Save Changes"
      onConfirm={handleSave}
      confirmDisabled={!canSave}
      loading={loading}
      maxWidth="sm"
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 0.5 }}>
        <TextField
          autoFocus
          margin="dense"
          id="assumption-content"
          label="Assumption Content"
          fullWidth
          multiline
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
        />
        <KeyMetricSourceFields
          connections={connections}
          providers={providers}
          value={source}
          onChange={setSource}
        />
        <ErrorAlert error={error} action="save" />
      </Box>
    </Dialog>
  )
}

const EditKeyMetricDialog = (props: EditKeyMetricDialogProps) => {
  const connectionsQuery = useQuery<{ analyticsConnections: AnalyticsConnection[] }>(
    GET_ANALYTICS_CONNECTIONS,
    { variables: { ideaId: props.ideaId } }
  )
  const providersQuery = useQuery<{ analyticsProviders: AnalyticsProviderInfo[] }>(
    GET_ANALYTICS_PROVIDERS
  )
  const loadError = connectionsQuery.error ?? providersQuery.error

  if (loadError) {
    return (
      <Dialog open onClose={props.onClose} title="Edit key metric" hideActions>
        <ErrorAlert error={loadError} label="Couldn't load the data sources" action="load" />
      </Dialog>
    )
  }
  if (!connectionsQuery.data || !providersQuery.data) {
    return (
      <Dialog open onClose={props.onClose} title="Edit key metric" hideActions>
        <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}>
          <CircularProgress size={24} aria-label="Loading data sources" />
        </Box>
      </Dialog>
    )
  }
  return (
    <KeyMetricForm
      {...props}
      connections={connectionsQuery.data.analyticsConnections}
      providers={providersQuery.data.analyticsProviders}
    />
  )
}

export default EditKeyMetricDialog
