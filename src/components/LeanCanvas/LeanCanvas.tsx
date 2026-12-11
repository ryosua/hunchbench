import { useQuery, useMutation } from '@apollo/client/react'
import { Box, CircularProgress, Alert, Link, Typography } from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from 'graphql/queries'
import type {
  GetCanvasDataQueryResult,
  CanvasSection as CanvasSectionType,
  Assumption,
} from 'graphql/types'
import {
  CREATE_ASSUMPTION,
  DELETE_ASSUMPTION,
  UPDATE_ASSUMPTION,
  REORDER_ASSUMPTIONS,
} from 'graphql/mutations'
import CreateAssumption from '../CreateAssumption'
import AssumptionNotes from '../AssumptionNotes'
import AssumptionFacts from '../AssumptionFacts'
import EditKeyMetricDialog from '../KeyMetric/EditKeyMetricDialog'
import { KEY_METRICS_SECTION } from '../KeyMetric/keyMetric'
import CanvasSection from './CanvasSection'
import DeleteConfirmationDialog from './DeleteConfirmationDialog'
import StatusLegend from './StatusLegend'
import { canvasGridTemplateAreas, sections } from './sections'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type LeanCanvasProps = {
  ideaId: string
  selectedCanvasId: string
}

const LeanCanvas = ({ ideaId, selectedCanvasId }: LeanCanvasProps) => {
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string
    hasTestCards: boolean
  } | null>(null)
  const [editingAssumption, setEditingAssumption] = useState<{
    id: string
    description: string
  } | null>(null)
  const [notesAssumption, setNotesAssumption] = useState<Assumption | null>(null)
  const [factsAssumptionId, setFactsAssumptionId] = useState<string | null>(null)

  const { loading, error, data } = useQuery<GetCanvasDataQueryResult>(GET_CANVAS_DATA, {
    variables: { id: selectedCanvasId },
    skip: !selectedCanvasId,
  })

  const canvasRefetchQueries = useMemo(
    () => [{ query: GET_CANVAS_DATA, variables: { id: selectedCanvasId } }],
    [selectedCanvasId]
  )

  const [createAssumptionMutation, { loading: creatingAssumption, error: createError }] =
    useMutation(CREATE_ASSUMPTION, { refetchQueries: canvasRefetchQueries })
  const [deleteAssumptionMutation, { loading: deletingAssumption, error: deleteError }] =
    useMutation(DELETE_ASSUMPTION, {
      refetchQueries: [
        { query: GET_CANVAS_DATA, variables: { id: selectedCanvasId } },
        {
          query: GET_TEST_CARDS_DATA,
          variables: { assumptionId: null, includeAssumption: false, canvasId: selectedCanvasId },
        },
      ],
    })
  const [updateAssumptionMutation, { loading: updatingAssumption, error: updateError }] =
    useMutation(UPDATE_ASSUMPTION, { refetchQueries: canvasRefetchQueries })
  const [reorderAssumptionsMutation, { error: reorderError }] = useMutation(REORDER_ASSUMPTIONS)

  useEffect(() => {
    setActiveSectionId(null)
    setDeleteConfirm(null)
    setEditingAssumption(null)
    setNotesAssumption(null)
  }, [selectedCanvasId])

  const handleAddAssumption = (sectionId: string) => {
    setActiveSectionId(sectionId)
  }

  const handleSubmitAssumption = (description: string) => {
    if (activeSectionId) {
      createAssumptionMutation({
        variables: {
          input: {
            canvasSectionId: activeSectionId,
            description: description,
          },
        },
      })
      setActiveSectionId(null)
    }
  }

  const handleNotesClick = (assumption: Assumption) => {
    setNotesAssumption(assumption)
  }

  const handleDeleteClick = (assumptionId: string, testCardsCount: number) => {
    setDeleteConfirm({ id: assumptionId, hasTestCards: testCardsCount > 0 })
  }

  const handleEditClick = (assumptionId: string, description: string) => {
    setEditingAssumption({ id: assumptionId, description })
  }

  const handleUpdateAssumption = (description: string) => {
    if (editingAssumption) {
      updateAssumptionMutation({
        variables: { id: editingAssumption.id, input: { description } },
      })
      setEditingAssumption(null)
    }
  }

  const handleConfirmDelete = () => {
    if (deleteConfirm) {
      deleteAssumptionMutation({ variables: { id: deleteConfirm.id } })
      setDeleteConfirm(null)
    }
  }

  const handleReorderAssumptions = (canvasSectionId: string, orderedIds: string[]) => {
    const section = data?.canvas?.sections.find(
      (candidate: CanvasSectionType) => candidate.id === canvasSectionId
    )
    if (!section) {
      return
    }

    const assumptionsById = new Map(
      section.assumptions.map((assumption) => [assumption.id, assumption])
    )
    const optimisticAssumptions = orderedIds
      .map((id, index) => {
        const existing = assumptionsById.get(id)
        if (!existing) {
          return null
        }
        return { ...existing, position: index }
      })
      .filter((assumption): assumption is Assumption => assumption !== null)

    reorderAssumptionsMutation({
      variables: {
        input: { canvasSectionId, assumptionIds: orderedIds },
      },
      optimisticResponse: {
        reorderAssumptions: optimisticAssumptions.map((assumption) => ({
          __typename: 'Assumption',
          id: assumption.id,
          description: assumption.description,
          status: assumption.status,
          position: assumption.position,
          canvasSectionId: assumption.canvasSectionId,
        })),
      },
      update: (cache) => {
        cache.updateQuery<GetCanvasDataQueryResult>(
          { query: GET_CANVAS_DATA, variables: { id: selectedCanvasId } },
          (cached) => {
            if (!cached?.canvas) {
              return cached
            }
            return {
              canvas: {
                ...cached.canvas,
                sections: cached.canvas.sections.map((cachedSection: CanvasSectionType) => {
                  if (cachedSection.id !== canvasSectionId) {
                    return cachedSection
                  }
                  const cachedAssumptionsById = new Map(
                    cachedSection.assumptions.map((assumption) => [assumption.id, assumption])
                  )
                  const reorderedAssumptions = orderedIds
                    .map((id, index) => {
                      const existing = cachedAssumptionsById.get(id)
                      if (!existing) {
                        return null
                      }
                      return { ...existing, position: index }
                    })
                    .filter((assumption): assumption is Assumption => assumption !== null)
                  return { ...cachedSection, assumptions: reorderedAssumptions }
                }),
              },
            }
          }
        )
      },
    }).catch(() => {
      return
    })
  }

  if (!selectedCanvasId || (loading && !data?.canvas)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', flexGrow: 1, pt: 10 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  if (error) {
    return (
      <Box sx={{ flexGrow: 1 }}>
        <ErrorAlert error={error} label="Couldn't load the canvas" action="load" />
      </Box>
    )
  }

  const canvasSections = data?.canvas?.sections || []
  const hasSections = canvasSections.length > 0
  const factsAssumption = canvasSections
    .flatMap((section: CanvasSectionType) => section.assumptions)
    .find((assumption) => assumption.id === factsAssumptionId)
  const editingKeyMetric = editingAssumption
    ? canvasSections
        .find((section: CanvasSectionType) => section.name === KEY_METRICS_SECTION)
        ?.assumptions.find((assumption) => assumption.id === editingAssumption.id)
    : undefined

  if (!hasSections) {
    return (
      <Box sx={{ flexGrow: 1 }}>
        <Alert severity="info">No canvas sections found for this canvas.</Alert>
      </Box>
    )
  }

  return (
    <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ mb: 1.5 }}>
        <StatusLegend />
      </Box>

      <ErrorAlert
        error={createError}
        label="Couldn't add the assumption"
        action="save"
        sx={{ mb: 1 }}
      />
      <ErrorAlert
        error={updateError}
        label="Couldn't update the assumption"
        action="save"
        sx={{ mb: 1 }}
      />
      <ErrorAlert
        error={deleteError}
        label="Couldn't delete the assumption"
        action="delete"
        sx={{ mb: 1 }}
      />
      <ErrorAlert
        error={reorderError}
        label="Couldn't reorder the assumptions"
        action="save"
        sx={{ mb: 1 }}
      />

      <Box
        sx={{
          flexGrow: 1,
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(5, 1fr)' },
          gridTemplateRows: { lg: 'repeat(3, minmax(150px, auto))' },
          gridTemplateAreas: { lg: canvasGridTemplateAreas },
          minHeight: { lg: 'calc(100vh - 200px)' },
        }}
      >
        {sections.map((sectionDef) => {
          const sectionData = canvasSections.find(
            (s: CanvasSectionType) => s.name === sectionDef.title
          )

          return (
            <CanvasSection
              key={sectionDef.id}
              sectionDef={sectionDef}
              sectionData={sectionData}
              onAddAssumption={handleAddAssumption}
              onDeleteClick={handleDeleteClick}
              onEditClick={handleEditClick}
              onNotesClick={handleNotesClick}
              onFactsClick={(assumption: Assumption) => setFactsAssumptionId(assumption.id)}
              onReorderAssumptions={handleReorderAssumptions}
              creatingAssumption={creatingAssumption}
              deletingAssumption={deletingAssumption}
            />
          )
        })}
      </Box>

      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
        Lean Canvas by Ash Maurya, adapted from the Business Model Canvas by Strategyzer, licensed
        under{' '}
        <Link href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">
          CC BY-SA 3.0
        </Link>
        .
      </Typography>

      {activeSectionId && (
        <CreateAssumption
          onSubmit={handleSubmitAssumption}
          onClose={() => setActiveSectionId(null)}
          loading={creatingAssumption}
        />
      )}

      {editingKeyMetric && (
        <EditKeyMetricDialog
          assumption={editingKeyMetric}
          ideaId={ideaId}
          canvasId={selectedCanvasId}
          onClose={() => setEditingAssumption(null)}
        />
      )}

      {editingAssumption && !editingKeyMetric && (
        <CreateAssumption
          onSubmit={handleUpdateAssumption}
          onClose={() => setEditingAssumption(null)}
          loading={updatingAssumption}
          initialContent={editingAssumption.description}
          title="Edit Assumption"
          confirmText="Save Changes"
        />
      )}

      {deleteConfirm && (
        <DeleteConfirmationDialog
          open={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          onConfirm={handleConfirmDelete}
          loading={deletingAssumption}
          hasTestCards={deleteConfirm.hasTestCards}
        />
      )}

      {notesAssumption && (
        <AssumptionNotes
          assumption={
            canvasSections
              .flatMap((s: CanvasSectionType) => s.assumptions)
              .find((a) => a.id === notesAssumption.id) ?? notesAssumption
          }
          canvasId={selectedCanvasId}
          open={!!notesAssumption}
          onClose={() => setNotesAssumption(null)}
        />
      )}

      {factsAssumption && (
        <AssumptionFacts
          assumption={factsAssumption}
          canvasId={selectedCanvasId}
          open
          onClose={() => setFactsAssumptionId(null)}
        />
      )}
    </Box>
  )
}

export default LeanCanvas
