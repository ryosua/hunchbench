import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { Box, Divider, Stack, Typography } from '@mui/material'
import type { Assumption } from 'graphql/types'
import { CREATE_FACT, DELETE_FACT, UPDATE_FACT, getFactRefetchOptions } from 'graphql/mutations'
import Dialog from 'domains/core/components/Dialog'
import { surface } from 'theme/tokens'
import FactForm, { type FactValues } from './FactForm'
import FactItem from './FactItem'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type AssumptionFactsProps = {
  assumption: Assumption
  canvasId: string
  open: boolean
  onClose: () => void
}

const factSx = {
  p: 1.25,
  borderRadius: '8px',
  bgcolor: surface.sunken,
  overflowWrap: 'anywhere',
}

const AssumptionFacts = ({ assumption, canvasId, open, onClose }: AssumptionFactsProps) => {
  const [editingFactId, setEditingFactId] = useState<string | null>(null)
  const refetchOptions = getFactRefetchOptions(canvasId)

  const [createFact, { loading: creating, error: createError }] = useMutation(
    CREATE_FACT,
    refetchOptions
  )
  const [updateFact, { loading: updating, error: updateError }] = useMutation(
    UPDATE_FACT,
    refetchOptions
  )
  const [deleteFact, { loading: deleting, error: deleteError }] = useMutation(
    DELETE_FACT,
    refetchOptions
  )

  const error = createError ?? updateError ?? deleteError

  const handleCreate = async (values: FactValues) => {
    await createFact({ variables: { input: { assumptionId: assumption.id, ...values } } })
  }

  const handleUpdate = async (values: FactValues) => {
    await updateFact({ variables: { id: editingFactId, input: values } })
    setEditingFactId(null)
  }

  const handleDelete = async (factId: string) => {
    await deleteFact({ variables: { id: factId } })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Facts for: ${assumption.description}`}
      maxWidth="sm"
      hideActions
      contentSx={{ pb: 3 }}
    >
      <>
        <ErrorAlert error={error} label="Couldn't save the fact" action="save" sx={{ mb: 1 }} />
        <Stack spacing={1} sx={{ mb: 2 }}>
          {assumption.facts.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No facts yet. Add a sourced fact that supports or contradicts this assumption.
            </Typography>
          )}
          {assumption.facts.map((fact) => (
            <Box key={fact.id} sx={factSx}>
              {editingFactId === fact.id ? (
                <FactForm
                  initialValues={fact}
                  submitLabel="Save"
                  submitting={updating}
                  onSubmit={handleUpdate}
                  onCancel={() => setEditingFactId(null)}
                />
              ) : (
                <FactItem
                  fact={fact}
                  disabled={deleting}
                  onEdit={(selected) => setEditingFactId(selected.id)}
                  onDelete={handleDelete}
                />
              )}
            </Box>
          ))}
        </Stack>
        <Divider sx={{ mb: 2 }} />
        <FactForm submitLabel="Add Fact" submitting={creating} onSubmit={handleCreate} />
      </>
    </Dialog>
  )
}

export default AssumptionFacts
