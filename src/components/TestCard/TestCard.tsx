import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation } from '@apollo/client/react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { Box, Paper, IconButton } from '@mui/material'
import EditTestCard from 'components/EditTestCard'
import type { TestCard as TestCardType } from 'graphql/types'
import { DELETE_TEST_CARD, getTestCardRefetchOptions } from 'graphql/mutations'
import TestCardHeader from './TestCardHeader'
import TestCardDetails from './TestCardDetails'
import TestCardDeleteDialog from './TestCardDeleteDialog'
import TestCardNotes from '../TestCardNotes'
import type { EvidenceSummary } from 'graphql/analyticsTypes'
import { EDIT_CARD_PARAM, EVIDENCE_PARAM, EXPANDED_CARD_PARAM } from '../../routing/paths'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type TestCardProps = {
  testCard: TestCardType
  currentAssumptionFilter?: string
  canvasId?: string
  evidenceSummary?: EvidenceSummary
}

const TestCard = ({
  testCard,
  currentAssumptionFilter,
  canvasId,
  evidenceSummary,
}: TestCardProps) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const showEditForm = searchParams.get(EDIT_CARD_PARAM) === testCard.id
  const isCollapsed = !searchParams.getAll(EXPANDED_CARD_PARAM).includes(testCard.id)
  const resolvedCanvasId = canvasId ?? 'default-canvas'
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: testCard.id,
    data: {
      testCard,
      currentAssumptionFilter,
    },
  })

  const [deleteTestCard, { loading: deletingCard, error: deleteError }] = useMutation(
    DELETE_TEST_CARD,
    getTestCardRefetchOptions(currentAssumptionFilter, resolvedCanvasId)
  )

  const handleDelete = () => setShowDeleteConfirm(true)
  const setEditParam = (testCardId?: string) =>
    setSearchParams(
      (params) => {
        const nextParams = new URLSearchParams(params)
        if (testCardId) {
          nextParams.set(EDIT_CARD_PARAM, testCardId)
        } else {
          nextParams.delete(EDIT_CARD_PARAM)
        }
        return nextParams
      },
      { replace: true }
    )
  const handleEdit = () => setEditParam(testCard.id)
  const handleOpenEvidence = () =>
    setSearchParams(
      (params) => {
        const nextParams = new URLSearchParams(params)
        nextParams.set(EVIDENCE_PARAM, testCard.id)
        return nextParams
      },
      { replace: true }
    )
  const handleToggleCollapse = () =>
    setSearchParams(
      (params) => {
        const expandedIds = params.getAll(EXPANDED_CARD_PARAM)
        const nextExpandedIds = expandedIds.includes(testCard.id)
          ? expandedIds.filter((id) => id !== testCard.id)
          : [...expandedIds, testCard.id]
        const nextParams = new URLSearchParams(params)
        nextParams.delete(EXPANDED_CARD_PARAM)
        nextExpandedIds.forEach((id) => nextParams.append(EXPANDED_CARD_PARAM, id))
        return nextParams
      },
      { replace: true }
    )

  const confirmDelete = async () => {
    try {
      await deleteTestCard({ variables: { id: testCard.id } })
    } catch {
      return
    } finally {
      setShowDeleteConfirm(false)
    }
  }

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 100 : 'auto',
  }

  return (
    <Paper
      variant="outlined"
      ref={setNodeRef}
      sx={{
        position: 'relative',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 0.25,
        py: 1.25,
        pl: 0.5,
        pr: 1.25,
        borderRadius: '10px',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
        transition: 'border-color 120ms',
        '&:hover': { borderColor: 'text.disabled' },
      }}
      style={style}
    >
      <IconButton
        ref={setActivatorNodeRef}
        aria-label="Reorder test card"
        data-test={`drag-test-card-${testCard.id}`}
        size="small"
        title="Drag to reorder"
        {...listeners}
        {...attributes}
        sx={{
          p: 0.25,
          mt: 0.125,
          flexShrink: 0,
          color: 'text.disabled',
          cursor: isDragging ? 'grabbing' : 'grab',
          touchAction: 'none',
          '&:hover': { color: 'text.secondary' },
        }}
      >
        <DragIndicatorIcon sx={{ fontSize: 18 }} />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <ErrorAlert
          error={deleteError}
          label="Couldn't delete the test card"
          action="delete"
          sx={{ mb: 1 }}
        />
        <TestCardHeader
          testCard={testCard}
          deletingCard={deletingCard}
          isCollapsed={isCollapsed}
          handleToggleCollapse={handleToggleCollapse}
          handleDelete={handleDelete}
          handleEdit={handleEdit}
          evidenceSummary={evidenceSummary}
          handleOpenEvidence={handleOpenEvidence}
        />
        <TestCardDetails testCard={testCard} isCollapsed={isCollapsed} />
        {!isCollapsed && <TestCardNotes testCard={testCard} canvasId={resolvedCanvasId} />}
      </Box>
      {showDeleteConfirm && (
        <TestCardDeleteDialog
          open={showDeleteConfirm}
          onClose={() => setShowDeleteConfirm(false)}
          onConfirm={confirmDelete}
          loading={deletingCard}
        />
      )}
      {showEditForm && (
        <EditTestCard
          testCard={testCard}
          onClose={() => setEditParam()}
          canvasId={resolvedCanvasId}
        />
      )}
    </Paper>
  )
}

export default TestCard
