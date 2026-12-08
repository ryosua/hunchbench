import { Box, Typography } from '@mui/material'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import TestCard from '../TestCard'
import type { TestCard as TestCardType } from '../../graphql/types'
import type { EvidenceSummary } from '../../graphql/analyticsTypes'
import type { TestCardStatus } from '../../types'
import { surface, tint, toneColor } from '../../theme/tokens'
import type { Tone } from '../../theme/tokens'

type TestCardsColumnProps = {
  status: TestCardStatus | string
  label: string
  tone?: Tone
  cards: TestCardType[]
  isDropTarget?: boolean
  currentAssumptionFilter?: string
  canvasId?: string
  evidenceSummaries?: EvidenceSummary[]
}

const TestCardsColumn = ({
  status,
  label,
  tone = 'neutral',
  cards,
  isDropTarget = false,
  currentAssumptionFilter,
  canvasId,
  evidenceSummaries = [],
}: TestCardsColumnProps) => {
  const { isOver, setNodeRef } = useDroppable({
    id: status,
  })

  return (
    <Box
      ref={setNodeRef}
      component="section"
      aria-label={`${label} test cards`}
      data-test={`test-cards-drop-${status}`}
      data-drop-target={isDropTarget || isOver}
      sx={{
        flex: '1 0 240px',
        maxWidth: 420,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '12px',
        bgcolor: isDropTarget || isOver ? tint[tone] : surface.sunken,
        outline: '2px solid',
        outlineOffset: -2,
        outlineColor: isDropTarget || isOver ? toneColor[tone] : 'transparent',
        transition: 'background-color 150ms, outline-color 150ms',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, pt: 1.25, pb: 0.5 }}>
        <Box
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: toneColor[tone] }}
        />
        <Typography variant="subtitle2" component="h3">
          {label}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {cards.length}
        </Typography>
      </Box>
      <Box
        sx={{
          flexGrow: 1,
          minHeight: '12rem',
          p: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <SortableContext
          items={cards.map((card) => card.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.map((testCard: TestCardType) => (
            <TestCard
              key={testCard.id}
              testCard={testCard}
              currentAssumptionFilter={currentAssumptionFilter}
              canvasId={canvasId}
              evidenceSummary={evidenceSummaries.find(
                (summary) => summary.testCardId === testCard.id
              )}
            />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <Typography
            variant="caption"
            sx={{
              textAlign: 'center',
              color: 'text.secondary',
              border: '1px dashed',
              borderColor: 'divider',
              borderRadius: '8px',
              py: 3,
              px: 1,
            }}
          >
            No cards in this column
          </Typography>
        )}
      </Box>
    </Box>
  )
}

export default TestCardsColumn
