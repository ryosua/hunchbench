import { Box, Typography, IconButton, CircularProgress } from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import EventOutlinedIcon from '@mui/icons-material/EventOutlined'
import type { TestCard as TestCardType } from 'graphql/types'
import type { EvidenceSummary } from 'graphql/analyticsTypes'
import EvidenceButton from '../Evidence/EvidenceButton'

const actionSx = { p: 0.375, color: 'text.secondary', '&:hover': { color: 'text.primary' } }

type TestCardHeaderProps = {
  testCard: TestCardType
  deletingCard: boolean
  isCollapsed: boolean
  handleToggleCollapse: () => void
  handleDelete: () => void
  handleEdit: () => void
  evidenceSummary?: EvidenceSummary
  handleOpenEvidence?: () => void
}

const TestCardHeader = ({
  testCard,
  deletingCard,
  isCollapsed,
  handleToggleCollapse,
  handleDelete,
  handleEdit,
  evidenceSummary,
  handleOpenEvidence,
}: TestCardHeaderProps) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, mb: 1 }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography
        variant="subtitle2"
        component="h3"
        sx={{ lineHeight: 1.35, pt: 0.375, overflowWrap: 'anywhere' }}
      >
        {testCard.description}
      </Typography>
      {testCard.dueDate && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}
        >
          <EventOutlinedIcon sx={{ fontSize: 13 }} />
          Due: {new Date(testCard.dueDate + 'T00:00:00').toLocaleDateString()}
        </Typography>
      )}
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, mr: -0.5 }}>
      {handleOpenEvidence && (
        <EvidenceButton
          summary={evidenceSummary}
          onClick={handleOpenEvidence}
          disabled={deletingCard}
        />
      )}
      <IconButton
        aria-label={isCollapsed ? 'Expand test card' : 'Collapse test card'}
        aria-expanded={!isCollapsed}
        size="small"
        onClick={handleToggleCollapse}
        disabled={deletingCard}
        sx={actionSx}
      >
        {isCollapsed ? <ExpandMoreIcon fontSize="small" /> : <ExpandLessIcon fontSize="small" />}
      </IconButton>
      <IconButton
        data-test={`edit-${testCard.description}`}
        size="small"
        onClick={handleEdit}
        title="Edit test card"
        disabled={deletingCard}
        sx={actionSx}
      >
        <EditOutlinedIcon sx={{ fontSize: 18 }} />
      </IconButton>
      <IconButton
        size="small"
        onClick={handleDelete}
        title="Delete test card"
        disabled={deletingCard}
        sx={{ ...actionSx, '&:hover': { color: 'error.main' } }}
      >
        {deletingCard ? (
          <CircularProgress size={16} color="inherit" />
        ) : (
          <DeleteOutlineIcon sx={{ fontSize: 18 }} />
        )}
      </IconButton>
    </Box>
  </Box>
)

export default TestCardHeader
