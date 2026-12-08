import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Box, IconButton, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import type { AnalyticsConnection, DashboardWidget } from '../../graphql/analyticsTypes'
import { tint } from '../../theme/tokens'
import ProviderMark from '../Analytics/ProviderMark'
import { providerColor } from '../Analytics/providerMarks'
import ActiveTestsWidget from './widgets/ActiveTestsWidget'
import AnalyticsWidgetBody from './widgets/AnalyticsWidgetBody'
import KeyMetricsWidget from './widgets/KeyMetricsWidget'

type WidgetCardProps = {
  widget: DashboardWidget
  canvasId: string
  connection: AnalyticsConnection | undefined
  rangeDays: number
  refresh: boolean
  editing: boolean
  dimensionLabel: string
  onEdit: () => void
  onRemove: () => void
  onWidthChange: (width: number) => void
}

const WidgetCard = ({
  widget,
  canvasId,
  connection,
  rangeDays,
  refresh,
  editing,
  dimensionLabel,
  onEdit,
  onRemove,
  onWidthChange,
}: WidgetCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: widget.id, disabled: !editing })

  return (
    <Paper
      ref={setNodeRef}
      component="section"
      aria-label={widget.title}
      variant="outlined"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      sx={{
        gridColumn: { xs: 'span 12', lg: `span ${widget.width}` },
        minWidth: 0,
        p: 2,
        borderRadius: '12px',
        opacity: isDragging ? 0.6 : 1,
        zIndex: isDragging ? 2 : 'auto',
        outline: editing ? '2px dashed' : 'none',
        outlineColor: 'primary.light',
        outlineOffset: 3,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, minHeight: 30 }}>
        {editing && (
          <IconButton
            ref={setActivatorNodeRef}
            aria-label={`Move ${widget.title}`}
            size="small"
            {...listeners}
            {...attributes}
            sx={{ cursor: 'grab', touchAction: 'none', color: 'text.secondary', ml: -0.5 }}
          >
            <DragIndicatorIcon fontSize="small" />
          </IconButton>
        )}
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 650 }}>
          {widget.title}
        </Typography>
        {connection && (
          <Box
            component="span"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              px: 1,
              py: 0.25,
              borderRadius: 99,
              bgcolor: tint.neutral,
              fontSize: '0.6875rem',
              fontWeight: 600,
              color: 'text.secondary',
              whiteSpace: 'nowrap',
            }}
          >
            <ProviderMark provider={connection.provider} size={14} />
            {connection.providerLabel}
          </Box>
        )}
        <Box sx={{ flexGrow: 1 }} />
        {editing && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={widget.width <= 6 ? 6 : 12}
              onChange={(_, width: number | null) => width && onWidthChange(width)}
              aria-label={`${widget.title} width`}
            >
              <ToggleButton value={6} sx={{ py: 0.25, px: 1, fontSize: '0.75rem' }}>
                Half
              </ToggleButton>
              <ToggleButton value={12} sx={{ py: 0.25, px: 1, fontSize: '0.75rem' }}>
                Full
              </ToggleButton>
            </ToggleButtonGroup>
            {widget.type !== 'activeTests' && widget.type !== 'keyMetrics' && (
              <IconButton aria-label={`Edit ${widget.title}`} size="small" onClick={onEdit}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            )}
            <IconButton
              aria-label={`Remove ${widget.title}`}
              size="small"
              onClick={onRemove}
              sx={{ '&:hover': { color: 'error.main' } }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>
      {widget.type === 'activeTests' ? (
        <ActiveTestsWidget canvasId={canvasId} refresh={refresh} />
      ) : widget.type === 'keyMetrics' ? (
        <KeyMetricsWidget canvasId={canvasId} refresh={refresh} />
      ) : connection ? (
        <AnalyticsWidgetBody
          widget={widget}
          rangeDays={rangeDays}
          refresh={refresh}
          dimensionLabel={dimensionLabel}
          color={providerColor(connection.provider)}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          This widget’s data source was removed.
        </Typography>
      )}
    </Paper>
  )
}

export default WidgetCard
