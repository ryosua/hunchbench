import { Box, Paper, Typography, IconButton } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import type { CanvasSection as CanvasSectionType, Assumption } from 'graphql/types'
import AssumptionCard from './AssumptionCard'

type SectionDefinition = {
  id: string
  title: string
  gridArea: string
  hint?: string
}

type CanvasSectionProps = {
  sectionDef: SectionDefinition
  sectionData: CanvasSectionType | undefined
  onAddAssumption: (sectionId: string) => void
  onDeleteClick: (assumptionId: string, testCardsCount: number) => void
  onEditClick: (assumptionId: string, description: string) => void
  onNotesClick: (assumption: Assumption) => void
  onFactsClick: (assumption: Assumption) => void
  onReorderAssumptions: (canvasSectionId: string, orderedIds: string[]) => void
  creatingAssumption: boolean
  deletingAssumption: boolean
}

const CanvasSection = ({
  sectionDef,
  sectionData,
  onAddAssumption,
  onDeleteClick,
  onEditClick,
  onNotesClick,
  onFactsClick,
  onReorderAssumptions,
  creatingAssumption,
  deletingAssumption,
}: CanvasSectionProps) => {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const assumptions = sectionData?.assumptions ?? []
  const assumptionIds = assumptions.map((assumption) => assumption.id)

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!sectionData || !over || active.id === over.id) {
      return
    }

    const oldIndex = assumptionIds.indexOf(active.id as string)
    const newIndex = assumptionIds.indexOf(over.id as string)
    if (oldIndex === -1 || newIndex === -1) {
      return
    }

    const reordered = [...assumptionIds]
    const [moved] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, moved)
    onReorderAssumptions(sectionData.id, reordered)
  }

  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{
        gridArea: { lg: sectionDef.gridArea },
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        p: 1.5,
        borderRadius: '12px',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1, minHeight: 28 }}>
        <Typography variant="subtitle2" component="h3" sx={{ lineHeight: 1.3 }}>
          {sectionDef.title}
        </Typography>
        {assumptions.length > 0 && (
          <Typography
            variant="caption"
            color="text.secondary"
            aria-label={`${assumptions.length} assumptions`}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {assumptions.length}
          </Typography>
        )}
        <Box sx={{ flexGrow: 1 }} />
        {sectionData && (
          <IconButton
            size="small"
            onClick={() => onAddAssumption(sectionData.id)}
            title="Add assumption"
            data-test={`add-assumption-${sectionDef.id}`}
            sx={{ p: 0.5, mr: -0.5, color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
            disabled={creatingAssumption}
          >
            <AddIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      {assumptions.length === 0 && sectionDef.hint && (
        <Typography variant="caption" color="text.secondary" sx={{ opacity: 0.85 }}>
          {sectionDef.hint}
        </Typography>
      )}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={assumptionIds} strategy={verticalListSortingStrategy}>
            {assumptions.map((assumption: Assumption) => (
              <AssumptionCard
                key={assumption.id}
                assumption={assumption}
                onDeleteClick={onDeleteClick}
                onEditClick={onEditClick}
                onNotesClick={onNotesClick}
                onFactsClick={onFactsClick}
                deletingAssumption={deletingAssumption}
              />
            ))}
          </SortableContext>
        </DndContext>
      </Box>
    </Paper>
  )
}

export default CanvasSection
