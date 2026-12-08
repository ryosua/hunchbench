import { useState, useEffect, useMemo } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { Alert } from '@mui/material'
import Dialog from 'domains/core/components/Dialog'
import { GET_CANVAS_DATA } from 'graphql/queries'
import { CREATE_TEST_CARD, getTestCardRefetchOptions } from 'graphql/mutations'
import type { GetCanvasDataQueryResult } from 'graphql/types'
import TestCardForm, { TestCardFormData } from '../TestCardForm/TestCardForm'

export type CreateTestCardProps = {
  isOpen: boolean
  onClose: () => void
  initialAssumptionId?: string
  canvasId?: string
}

const CreateTestCard = ({
  isOpen,
  onClose,
  initialAssumptionId,
  canvasId,
}: CreateTestCardProps) => {
  const resolvedCanvasId = canvasId ?? 'default-canvas'

  const {
    data: assumptionData,
    loading: loadingAssumptions,
    error: assumptionError,
  } = useQuery<GetCanvasDataQueryResult>(GET_CANVAS_DATA, {
    variables: { id: resolvedCanvasId },
  })

  const allAssumptions = useMemo(
    () => assumptionData?.canvas?.sections?.flatMap((s) => s.assumptions) || [],
    [assumptionData?.canvas?.sections]
  )

  const [createTestCard, { loading: creatingTestCard, error: createError }] = useMutation(
    CREATE_TEST_CARD,
    getTestCardRefetchOptions(initialAssumptionId, resolvedCanvasId)
  )

  const [formData, setFormData] = useState<TestCardFormData>({
    description: '',
    dueDate: '',
    hypothesis: '',
    method: '',
    criteria: '',
    successCriteria: '',
    targetAudience: '',
    cost: '',
    assumptionId: '',
  })

  useEffect(() => {
    if (initialAssumptionId && allAssumptions.length > 0) {
      const assumptionExists = allAssumptions.some((a) => a.id === initialAssumptionId)
      if (assumptionExists) {
        setFormData((prev) => ({ ...prev, assumptionId: initialAssumptionId }))
      } else {
        // Optionally, handle the case where the initialAssumptionId is not found
        // For now, we'll just not set it, leaving it to the default or user selection
        setFormData((prev) => ({ ...prev, assumptionId: '' })) // Or keep previous if that's desired
      }
    } else if (!initialAssumptionId) {
      // If no initialAssumptionId is provided, ensure it's empty or default
      setFormData((prev) => ({ ...prev, assumptionId: '' }))
    }
    // Add allAssumptions to dependency array
  }, [initialAssumptionId, allAssumptions])

  const handleFormChange = (fieldName: keyof TestCardFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }))
  }

  const isFormValid =
    formData.description.trim() &&
    formData.hypothesis.trim() &&
    formData.method.trim() &&
    formData.criteria.trim() &&
    formData.successCriteria.trim() &&
    formData.assumptionId !== ''

  const handleFormSubmit = async () => {
    if (!isFormValid) return

    try {
      await createTestCard({
        variables: {
          input: {
            ...formData,
            status: 'defined',
            dueDate: formData.dueDate || null,
            cost: formData.cost ? parseFloat(formData.cost) : null,
            assumptionId: formData.assumptionId || undefined,
          },
        },
      })
      onClose()
    } catch (err) {
      console.error('Failed to create test card:', err)
    }
  }

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Create Test Card"
      confirmText="Create"
      onConfirm={handleFormSubmit}
      confirmDisabled={!isFormValid || creatingTestCard || loadingAssumptions}
      loading={creatingTestCard}
      maxWidth="md"
    >
      {assumptionError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Error loading assumptions: {assumptionError.message}
        </Alert>
      )}
      {createError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Error creating test card: {createError.message}
        </Alert>
      )}
      <TestCardForm
        formData={formData}
        onFormChange={handleFormChange}
        assumptionSections={assumptionData?.canvas?.sections || []}
        loadingAssumptions={loadingAssumptions}
        isSubmitting={creatingTestCard}
      />
    </Dialog>
  )
}

export default CreateTestCard
