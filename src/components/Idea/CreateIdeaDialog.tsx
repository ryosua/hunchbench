import { useEffect, useState } from 'react'
import { Box, TextField } from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'

type CreateIdeaDialogProps = {
  open: boolean
  onClose: () => void
  onCreate: (input: { name: string; description?: string }) => void
  loading?: boolean
}

const CreateIdeaDialog = ({ open, onClose, onCreate, loading = false }: CreateIdeaDialogProps) => {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    if (!open) {
      setName('')
      setDescription('')
    }
  }, [open])

  const handleCreate = () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      return
    }

    onCreate({ name: trimmedName, description: description.trim() || undefined })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New Idea"
      confirmText="Create Idea"
      onConfirm={handleCreate}
      confirmDisabled={!name.trim() || loading}
      loading={loading}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        <TextField
          label="Idea Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          fullWidth
          required
          autoFocus
        />
        <TextField
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          fullWidth
          multiline
          minRows={2}
        />
      </Box>
    </Dialog>
  )
}

export default CreateIdeaDialog
