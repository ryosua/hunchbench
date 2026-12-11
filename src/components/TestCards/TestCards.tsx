import { useQuery, useMutation } from '@apollo/client/react'
import { Box, Typography, Button, Chip, CircularProgress } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import FilterListOffIcon from '@mui/icons-material/FilterListOff'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core'
import { GET_TEST_CARDS_DATA } from '../../graphql/queries'
import { GET_EVIDENCE_SUMMARIES } from '../../graphql/analytics'
import type { EvidenceSummary } from '../../graphql/analyticsTypes'
import EvidenceDrawer from '../Evidence'
import {
  REORDER_TEST_CARDS,
  UPDATE_TEST_CARD,
  getTestCardRefetchOptions,
} from '../../graphql/mutations'
import type { GetTestCardsDataQueryResult, TestCard as TestCardType } from '../../graphql/types'
import CreateTestCard from '../CreateTestCard'
import TestCardsColumn from './TestCardsColumn'
import TestCardPreview from '../TestCard/TestCardPreview'
import {
  applyMove,
  boardCollisionDetection,
  dropStatus,
  planMove,
  reorderInput,
} from './boardMoves'
import type { BoardMove } from './boardMoves'
import { COLUMNS } from './columns'
import { ASSUMPTION_PARAM } from '../../routing/paths'
import { tint } from '../../theme/tokens'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type TestCardsProps = {
  ideaId: string
  canvasId?: string
}

const TestCards = ({ ideaId, canvasId }: TestCardsProps) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const assumptionId = searchParams.get(ASSUMPTION_PARAM) ?? undefined
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [activeCard, setActiveCard] = useState<TestCardType | null>(null)
  const [overStatus, setOverStatus] = useState<string | null>(null)
  const [pendingMove, setPendingMove] = useState<BoardMove | null>(null)
  const resolvedCanvasId = canvasId ?? 'default-canvas'

  const { loading, error, data } = useQuery<GetTestCardsDataQueryResult>(GET_TEST_CARDS_DATA, {
    variables: {
      assumptionId: assumptionId || null,
      includeAssumption: !!assumptionId,
      canvasId: resolvedCanvasId,
    },
  })

  const { data: summaryData } = useQuery<{ evidenceSummaries: EvidenceSummary[] }>(
    GET_EVIDENCE_SUMMARIES,
    { variables: { canvasId: resolvedCanvasId }, errorPolicy: 'ignore' }
  )
  const evidenceSummaries = summaryData?.evidenceSummaries ?? []

  const [updateTestCard, { error: updateError }] = useMutation(UPDATE_TEST_CARD, {
    ...getTestCardRefetchOptions(assumptionId, resolvedCanvasId),
    awaitRefetchQueries: true,
  })
  const [reorderTestCards, { error: reorderError }] = useMutation(REORDER_TEST_CARDS, {
    ...getTestCardRefetchOptions(assumptionId, resolvedCanvasId),
    awaitRefetchQueries: true,
  })
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const testCards = applyMove(data?.testCards || [], pendingMove)
  const filteringAssumption = data?.assumption

  const handleClearFilter = () => {
    setSearchParams((params) => {
      const nextParams = new URLSearchParams(params)
      nextParams.delete(ASSUMPTION_PARAM)
      return nextParams
    })
  }

  const resetDrag = () => {
    setActiveCard(null)
    setOverStatus(null)
  }

  const handleDragStart = ({ active }: DragStartEvent) =>
    setActiveCard(testCards.find((card) => card.id === active.id) ?? null)

  const handleDragOver = ({ over }: DragOverEvent) => setOverStatus(dropStatus(testCards, over?.id))

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    const draggedCard = testCards.find((card) => card.id === active.id)
    const move = planMove(testCards, active.id, over?.id)
    resetDrag()

    if (!draggedCard || !move) {
      return
    }

    setPendingMove(move)
    try {
      if (draggedCard.status !== move.status) {
        await updateTestCard({
          variables: { id: move.cardId, input: { status: move.status } },
        })
      }

      await reorderTestCards({
        variables: { input: reorderInput(resolvedCanvasId, move, assumptionId) },
      })
    } catch {
      return
    } finally {
      setPendingMove(null)
    }
  }

  if (loading && !data) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', flexGrow: 1, pt: 10 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  if (error) {
    return (
      <Box sx={{ flexGrow: 1 }}>
        <ErrorAlert error={error} label="Couldn't load the test cards" action="load" />
      </Box>
    )
  }

  return (
    <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', width: '100%', minWidth: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 1.5,
          rowGap: 1,
          mb: 2,
        }}
      >
        <Typography variant="h5" component="h2">
          Test Cards
        </Typography>
        {filteringAssumption && (
          <Chip
            label={`Filtered by Assumption: "${filteringAssumption.description}"`}
            size="small"
            onDelete={handleClearFilter}
            deleteIcon={<FilterListOffIcon aria-label="Clear assumption filter" role="img" />}
            sx={{
              maxWidth: 'min(100%, 480px)',
              bgcolor: tint.primary,
              '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
            }}
            title={filteringAssumption.description}
          />
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setIsCreateDialogOpen(true)}
          sx={{ flexShrink: 0 }}
        >
          New Test Card
        </Button>
      </Box>
      <ErrorAlert
        error={updateError || reorderError}
        label="Couldn't move the test card"
        action="save"
        sx={{ mb: 1.5 }}
      />
      <DndContext
        sensors={sensors}
        collisionDetection={boardCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={resetDrag}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'stretch',
            gap: 1.5,
            overflowX: 'auto',
            pb: 1,
            flexGrow: 1,
          }}
        >
          {COLUMNS.map(({ status, label, tone }) => {
            const columnCards = testCards.filter((card: TestCardType) => card.status === status)
            return (
              <TestCardsColumn
                key={status}
                status={status}
                label={label}
                tone={tone}
                cards={columnCards}
                isDropTarget={activeCard !== null && overStatus === status}
                currentAssumptionFilter={assumptionId}
                canvasId={resolvedCanvasId}
                evidenceSummaries={evidenceSummaries}
              />
            )
          })}
        </Box>
        <DragOverlay>{activeCard && <TestCardPreview testCard={activeCard} />}</DragOverlay>
      </DndContext>
      <EvidenceDrawer
        ideaId={ideaId}
        canvasId={resolvedCanvasId}
        testCards={data?.testCards ?? []}
        summaries={evidenceSummaries}
        assumptionFilter={assumptionId}
      />
      <CreateTestCard
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        initialAssumptionId={assumptionId}
        canvasId={resolvedCanvasId}
      />
    </Box>
  )
}

export default TestCards
