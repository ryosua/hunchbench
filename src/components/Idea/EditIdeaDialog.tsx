import { useEffect, useState } from 'react'
import { Box, TextField } from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'

type EditIdeaDialogProps = {
  open: boolean
  onClose: () => void
  onSave: (input: { name: string; description?: string }) => void
  loading?: boolean
  initialName?: string
  initialDescription?: string | null
}

const EditIdeaDialog = ({
  open,
  onClose,
  onSave,
  loading = false,
  initialName = '',
  initialDescription = '',
}: EditIdeaDialogProps) => {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription ?? '')

  useEffect(() => {
    if (open) {
      setName(initialName)
      setDescription(initialDescription ?? '')
    }
  }, [open, initialDescription, initialName])

  const handleSave = () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      return
    }

    onSave({ name: trimmedName, description: description.trim() || undefined })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Idea"
      confirmText="Save Changes"
      onConfirm={handleSave}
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

export default EditIdeaDialog
