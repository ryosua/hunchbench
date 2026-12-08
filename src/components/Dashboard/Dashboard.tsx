import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import CheckIcon from '@mui/icons-material/Check'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable'
import {
  ADD_PRESET_WIDGETS,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_DASHBOARD,
  REMOVE_DASHBOARD_WIDGET,
  REORDER_DASHBOARD_WIDGETS,
  SET_DASHBOARD_RANGE,
  UPDATE_DASHBOARD_WIDGET,
} from '../../graphql/analytics'
import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  Dashboard as DashboardType,
  DashboardWidget,
} from '../../graphql/analyticsTypes'
import DashboardEmptyState from './DashboardEmptyState'
import DataSourcesDialog from './DataSourcesDialog'
import WidgetCard from './WidgetCard'
import WidgetDialog from './WidgetDialog'

type DashboardProps = {
  ideaId: string
  canvasId: string
  ideaName?: string
}

const RANGES = [7, 28, 90]

const widgetInput = (widget: DashboardWidget, width: number) => ({
  type: widget.type,
  title: widget.title,
  width,
  connectionId: widget.connectionId,
  query: widget.query
    ? {
        metrics: widget.query.metrics,
        dimension: widget.query.dimension,
        filters: widget.query.filters.map(({ field, operator, values }) => ({
          field,
          operator,
          values,
        })),
        limit: widget.query.limit,
      }
    : null,
  flagAnomalies: widget.flagAnomalies,
})

const Dashboard = ({ ideaId, canvasId, ideaName }: DashboardProps) => {
  const [editing, setEditing] = useState(false)
  const [refreshCount, setRefreshCount] = useState(0)
  const [dataSourcesOpen, setDataSourcesOpen] = useState(false)
  const [widgetDialog, setWidgetDialog] = useState<{ widget?: DashboardWidget } | null>(null)
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const dashboardRefetch = {
    refetchQueries: [{ query: GET_DASHBOARD, variables: { ideaId } }],
    awaitRefetchQueries: true,
  }

  const dashboardQuery = useQuery<{ dashboard: DashboardType }>(GET_DASHBOARD, {
    variables: { ideaId },
  })
  const connectionsQuery = useQuery<{ analyticsConnections: AnalyticsConnection[] }>(
    GET_ANALYTICS_CONNECTIONS,
    { variables: { ideaId } }
  )
  const providersQuery = useQuery<{ analyticsProviders: AnalyticsProviderInfo[] }>(
    GET_ANALYTICS_PROVIDERS
  )
  const [setRange] = useMutation(SET_DASHBOARD_RANGE)
  const [addPresets, { loading: addingPresets, error: presetError }] = useMutation(
    ADD_PRESET_WIDGETS,
    dashboardRefetch
  )
  const [removeWidget, { error: removeError }] = useMutation(
    REMOVE_DASHBOARD_WIDGET,
    dashboardRefetch
  )
  const [updateWidget, { error: updateError }] = useMutation(
    UPDATE_DASHBOARD_WIDGET,
    dashboardRefetch
  )
  const [reorderWidgets, { error: reorderError }] = useMutation(
    REORDER_DASHBOARD_WIDGETS,
    dashboardRefetch
  )

  const dashboard = dashboardQuery.data?.dashboard
  const connections = connectionsQuery.data?.analyticsConnections ?? []
  const providers = providersQuery.data?.analyticsProviders ?? []
  const loadError = dashboardQuery.error ?? connectionsQuery.error ?? providersQuery.error

  if (loadError) {
    return (
      <Box sx={{ flexGrow: 1 }}>
        <Alert severity="error">Error loading the dashboard: {loadError.message}</Alert>
      </Box>
    )
  }
  if (!dashboard || !connectionsQuery.data || !providersQuery.data) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', flexGrow: 1, pt: 10 }}>
        <CircularProgress size={28} aria-label="Loading dashboard" />
      </Box>
    )
  }

  const rangeDays = dashboard.rangeDays
  const byId = new Map(dashboard.widgets.map((widget) => [widget.id, widget]))
  const widgets = pendingOrder
    ? pendingOrder.flatMap((id) => byId.get(id) ?? [])
    : dashboard.widgets
  const hasActiveTests = widgets.some((widget) => widget.type === 'activeTests')
  const hasKeyMetrics = widgets.some((widget) => widget.type === 'keyMetrics')
  const refresh = refreshCount > 0

  const handleRange = (days: number | null) => {
    if (!days || days === rangeDays) return
    setRange({
      variables: { ideaId, rangeDays: days },
      optimisticResponse: {
        setDashboardRange: { __typename: 'Dashboard', id: dashboard.id, rangeDays: days },
      },
    })
  }

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = widgets.map((widget) => widget.id)
    const order = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    setPendingOrder(order)
    try {
      await reorderWidgets({ variables: { ideaId, widgetIds: order } })
    } catch {
      return
    } finally {
      setPendingOrder(null)
    }
  }

  const dimensionLabel = (widget: DashboardWidget) => {
    const connection = connections.find((candidate) => candidate.id === widget.connectionId)
    const provider = providers.find((candidate) => candidate.key === connection?.provider)
    const dimension = widget.query?.dimension ?? ''
    return provider?.dimensions.find((option) => option.value === dimension)?.label ?? dimension
  }

  const actionError = presetError ?? removeError ?? updateError ?? reorderError

  return (
    <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', width: '100%', minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography variant="h5" component="h2">
            {editing ? 'Dashboard · Editing' : 'Dashboard'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {editing
              ? 'Drag widgets to reorder them. Changes save as you go.'
              : 'Numbers are cached for 5 minutes. Refresh fetches them again.'}
          </Typography>
        </Box>
        {editing ? (
          <>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<AddIcon />}
              onClick={() => setWidgetDialog({})}
            >
              Add widget
            </Button>
            <Button variant="contained" startIcon={<CheckIcon />} onClick={() => setEditing(false)}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button
              color="inherit"
              startIcon={<SettingsOutlinedIcon />}
              onClick={() => setDataSourcesOpen(true)}
              sx={{ color: 'text.secondary' }}
            >
              Data sources ({connections.length})
            </Button>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={rangeDays}
              onChange={(_, days: number | null) => handleRange(days)}
              aria-label="Date range"
            >
              {RANGES.map((days) => (
                <ToggleButton key={days} value={days} sx={{ px: 1.5 }}>
                  {days} days
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<RefreshIcon />}
              onClick={() => setRefreshCount((count) => count + 1)}
              disabled={widgets.length === 0}
            >
              Refresh
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<EditOutlinedIcon />}
              onClick={() => setEditing(true)}
              disabled={connections.length === 0 && widgets.length === 0}
            >
              Edit
            </Button>
          </>
        )}
      </Box>

      {actionError && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {actionError.message}
        </Alert>
      )}

      {widgets.length === 0 ? (
        <DashboardEmptyState
          hasConnections={connections.length > 0}
          onAddDataSource={() => setDataSourcesOpen(true)}
          onAddPresets={() => addPresets({ variables: { ideaId } }).catch(() => undefined)}
          onAddWidget={() => {
            setEditing(true)
            setWidgetDialog({})
          }}
          addingPresets={addingPresets}
        />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={widgets.map((widget) => widget.id)}
            strategy={rectSortingStrategy}
          >
            <Box
              sx={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 2 }}
            >
              {widgets.map((widget) => (
                <WidgetCard
                  key={`${widget.id}-${refreshCount}`}
                  widget={widget}
                  canvasId={canvasId}
                  connection={connections.find(
                    (connection) => connection.id === widget.connectionId
                  )}
                  rangeDays={rangeDays}
                  refresh={refresh}
                  editing={editing}
                  dimensionLabel={dimensionLabel(widget)}
                  onEdit={() => setWidgetDialog({ widget })}
                  onRemove={() =>
                    removeWidget({ variables: { id: widget.id } }).catch(() => undefined)
                  }
                  onWidthChange={(width) =>
                    updateWidget({
                      variables: { id: widget.id, input: widgetInput(widget, width) },
                    }).catch(() => undefined)
                  }
                />
              ))}
              {editing && (
                <Box
                  component="button"
                  type="button"
                  onClick={() => setWidgetDialog({})}
                  sx={{
                    gridColumn: 'span 12',
                    border: '2px dashed',
                    borderColor: 'divider',
                    borderRadius: '12px',
                    bgcolor: 'transparent',
                    color: 'text.secondary',
                    font: 'inherit',
                    fontWeight: 600,
                    py: 3,
                    cursor: 'pointer',
                    '&:hover': { borderColor: 'primary.main', color: 'primary.main' },
                  }}
                >
                  + Add widget
                </Box>
              )}
            </Box>
          </SortableContext>
        </DndContext>
      )}

      <DataSourcesDialog
        open={dataSourcesOpen}
        onClose={() => setDataSourcesOpen(false)}
        ideaId={ideaId}
        ideaName={ideaName}
        connections={connections}
        providers={providers}
      />
      <WidgetDialog
        open={widgetDialog !== null}
        onClose={() => setWidgetDialog(null)}
        ideaId={ideaId}
        connections={connections}
        providers={providers}
        widget={widgetDialog?.widget}
        hasActiveTests={hasActiveTests}
        hasKeyMetrics={hasKeyMetrics}
      />
    </Box>
  )
}

export default Dashboard
