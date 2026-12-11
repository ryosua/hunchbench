import { useState, useEffect, useMemo } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import Dialog from 'domains/core/components/Dialog'
import TestCardForm, { TestCardFormData } from 'components/TestCardForm/TestCardForm'
import { GET_CANVAS_DATA } from 'graphql/queries'
import {
  UPDATE_TEST_CARD,
  getTestCardRefetchOptions,
  evictStaleTestCardLists,
} from 'graphql/mutations'
import type { GetCanvasDataQueryResult, TestCard as TestCardType } from 'graphql/types'
import ErrorAlert from 'domains/core/components/ErrorAlert'

export type EditTestCardProps = {
  onClose: () => void
  testCard: TestCardType
  canvasId?: string
}

const EditTestCard = ({ onClose, testCard, canvasId }: EditTestCardProps) => {
  const resolvedCanvasId = canvasId ?? 'default-canvas'

  const {
    data: assumptionData,
    loading: loadingAssumptions,
    error: assumptionError,
  } = useQuery<GetCanvasDataQueryResult>(GET_CANVAS_DATA, {
    variables: { id: resolvedCanvasId },
  })

  const [updateTestCard, { loading: updatingTestCard, error: updateError }] =
    useMutation(UPDATE_TEST_CARD)

  const [formData, setFormData] = useState<TestCardFormData>({
    description: testCard.description || '',
    dueDate: testCard.dueDate || '',
    hypothesis: testCard.hypothesis || '',
    method: testCard.method || '',
    criteria: testCard.criteria || '',
    successCriteria: testCard.successCriteria || '',
    targetAudience: testCard.targetAudience || '',
    cost: testCard.cost?.toString() || '',
    assumptionId: testCard.assumptionId || '',
  })

  useEffect(() => {
    setFormData({
      description: testCard.description || '',
      dueDate: testCard.dueDate || '',
      hypothesis: testCard.hypothesis || '',
      method: testCard.method || '',
      criteria: testCard.criteria || '',
      successCriteria: testCard.successCriteria || '',
      targetAudience: testCard.targetAudience || '',
      cost: testCard.cost?.toString() || '',
      assumptionId: testCard.assumptionId || '',
    })
  }, [testCard])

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

    const assumptionChanged = formData.assumptionId !== testCard.assumptionId
    const refetchQueries = assumptionChanged
      ? [
          ...getTestCardRefetchOptions(testCard.assumptionId, resolvedCanvasId).refetchQueries,
          ...getTestCardRefetchOptions(formData.assumptionId, resolvedCanvasId).refetchQueries,
        ]
      : getTestCardRefetchOptions(testCard.assumptionId, resolvedCanvasId).refetchQueries
    const update = evictStaleTestCardLists(
      resolvedCanvasId,
      testCard.assumptionId,
      ...(assumptionChanged ? [formData.assumptionId] : [])
    )

    try {
      await updateTestCard({
        variables: {
          id: testCard.id,
          input: {
            assumptionId: formData.assumptionId,
            description: formData.description,
            hypothesis: formData.hypothesis,
            method: formData.method,
            criteria: formData.criteria,
            successCriteria: formData.successCriteria,
            targetAudience: formData.targetAudience,
            dueDate: formData.dueDate || null,
            cost: formData.cost ? parseFloat(formData.cost) : null,
          },
        },
        refetchQueries,
        update,
      })
      onClose()
    } catch (err) {
      console.error('Failed to update test card:', err)
    }
  }

  return (
    <Dialog
      open={true}
      onClose={onClose}
      title="Edit Test Card"
      confirmText="Save Changes"
      onConfirm={handleFormSubmit}
      confirmDisabled={!isFormValid || updatingTestCard || loadingAssumptions}
      loading={updatingTestCard}
      maxWidth="md"
    >
      <ErrorAlert
        error={assumptionError}
        label="Couldn't load the assumptions"
        action="load"
        sx={{ mb: 2 }}
      />
      <ErrorAlert
        error={updateError}
        label="Couldn't update the test card"
        action="save"
        sx={{ mb: 2 }}
      />
      <TestCardForm
        formData={useMemo(
          () => ({
            ...formData,
            // Pass '' as assumptionId to TestCardForm while assumptions are loading or if there's an error,
            // to match the "Loading..." or "No assumptions found" MenuItem value and prevent MUI warning.
            // Once loaded successfully, the actual formData.assumptionId will be used.
            assumptionId: loadingAssumptions || assumptionError ? '' : formData.assumptionId,
          }),
          [formData, loadingAssumptions, assumptionError]
        )}
        onFormChange={handleFormChange}
        assumptionSections={assumptionData?.canvas?.sections || []}
        loadingAssumptions={loadingAssumptions}
        isSubmitting={updatingTestCard}
      />
    </Dialog>
  )
}

export default EditTestCard
