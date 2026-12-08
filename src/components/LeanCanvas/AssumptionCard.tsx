import { useNavigate, useParams } from 'react-router-dom'
import { Box, ButtonBase, Paper, Typography, IconButton } from '@mui/material'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import NotesOutlinedIcon from '@mui/icons-material/NotesOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Assumption } from 'graphql/types'
import { testCardsPath } from 'routing/paths'
import { surface, tint, toneColor, visuallyHidden } from 'theme/tokens'
import KeyMetricLiveValue from '../KeyMetric/KeyMetricLiveValue'
import { assumptionStatusMeta } from './assumptionStatus'

const actionButtonSx = { p: 0.375, color: 'text.secondary' }

const metaButtonSx = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.375,
  px: 0.625,
  py: 0.25,
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '0.75rem',
  fontVariantNumeric: 'tabular-nums',
  color: 'text.secondary',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
}

type AssumptionCardProps = {
  assumption: Assumption
  onDeleteClick: (assumptionId: string, testCardsCount: number) => void
  onEditClick: (assumptionId: string, description: string) => void
  onNotesClick: (assumption: Assumption) => void
  onFactsClick: (assumption: Assumption) => void
  deletingAssumption: boolean
}

const AssumptionCard = ({
  assumption,
  onDeleteClick,
  onEditClick,
  onNotesClick,
  onFactsClick,
  deletingAssumption,
}: AssumptionCardProps) => {
  const navigate = useNavigate()
  const { ideaId = '' } = useParams<{ ideaId: string }>()
  const linkedTestCardsCount = assumption.testCards.length
  const { label: statusLabel, tone } = assumptionStatusMeta(assumption.status)
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: assumption.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 100 : 'auto',
  }

  return (
    <Paper
      ref={setNodeRef}
      elevation={0}
      style={style}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        pl: 1.5,
        pr: 0.75,
        pt: 1,
        pb: 0.5,
        borderRadius: '8px',
        bgcolor: tint[tone],
        boxShadow: isDragging ? surface.raisedShadow : 'none',
        '&::before': {
          content: '""',
          position: 'absolute',
          insetBlock: 0,
          left: 0,
          width: 3,
          bgcolor: toneColor[tone],
        },
        '& .assumption-actions': { opacity: 0.6, transition: 'opacity 120ms' },
        '&:hover .assumption-actions, &:focus-within .assumption-actions': { opacity: 1 },
        '@media (hover: none)': { '& .assumption-actions': { opacity: 1 } },
      }}
    >
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        {assumption.description}
      </Typography>
      {assumption.metric && (
        <KeyMetricLiveValue assumptionId={assumption.id} metric={assumption.metric} />
      )}
      <Box component="span" sx={visuallyHidden}>
        Status: {statusLabel}
      </Box>

      <Box
        className="assumption-actions"
        sx={{ display: 'flex', alignItems: 'center', mt: 0.25, ml: -0.75 }}
      >
        <IconButton
          ref={setActivatorNodeRef}
          aria-label="Reorder assumption"
          size="small"
          title="Drag to reorder"
          data-test={`drag-assumption-${assumption.id}`}
          {...listeners}
          {...attributes}
          sx={{ ...actionButtonSx, cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
        >
          <DragIndicatorIcon sx={{ fontSize: 16 }} />
        </IconButton>
        <Box sx={{ flexGrow: 1 }} />
        {linkedTestCardsCount > 0 && (
          <ButtonBase
            data-test={`edit-${assumption.description}`}
            sx={metaButtonSx}
            title={`View ${linkedTestCardsCount} linked test card(s)`}
            aria-label={`View ${linkedTestCardsCount} linked test card(s)`}
            onClick={() => navigate(testCardsPath(ideaId, assumption.id))}
          >
            <AssignmentTurnedInOutlinedIcon sx={{ fontSize: 14 }} />
            {linkedTestCardsCount}
          </ButtonBase>
        )}
        <ButtonBase
          sx={metaButtonSx}
          title={`Facts (${assumption.facts.length})`}
          aria-label="Assumption facts"
          onClick={() => onFactsClick(assumption)}
        >
          <FactCheckOutlinedIcon sx={{ fontSize: 14 }} />
          {assumption.facts.length}
        </ButtonBase>
        <ButtonBase
          data-test={`notes-${assumption.id}`}
          sx={metaButtonSx}
          title={`Notes (${assumption.notes.length})`}
          aria-label="Assumption notes"
          onClick={() => onNotesClick(assumption)}
        >
          <NotesOutlinedIcon sx={{ fontSize: 14 }} />
          {assumption.notes.length}
        </ButtonBase>
        <IconButton
          aria-label="Edit assumption"
          size="small"
          onClick={() => onEditClick(assumption.id, assumption.description)}
          title="Edit assumption"
          sx={actionButtonSx}
          data-test={`edit-assumption-${assumption.id}`}
          disabled={deletingAssumption}
        >
          <EditOutlinedIcon sx={{ fontSize: 16 }} />
        </IconButton>
        <IconButton
          data-test={`delete-${assumption.description}`}
          size="small"
          onClick={() => onDeleteClick(assumption.id, linkedTestCardsCount)}
          title="Delete assumption"
          sx={{ ...actionButtonSx, '&:hover': { color: 'error.main' } }}
          disabled={deletingAssumption}
        >
          <DeleteOutlineIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>
    </Paper>
  )
}

export default AssumptionCard
