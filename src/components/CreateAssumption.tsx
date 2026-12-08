import { useEffect, useState } from 'react'
import { TextField } from '@mui/material'
import Dialog from 'domains/core/components/Dialog'

type CreateAssumptionProps = {
  onSubmit: (content: string) => void
  onClose: () => void
  loading?: boolean
  initialContent?: string
  title?: string
  confirmText?: string
}

const CreateAssumption = ({
  onSubmit,
  onClose,
  loading,
  initialContent = '',
  title = 'Add Assumption',
  confirmText = 'Add Assumption',
}: CreateAssumptionProps) => {
  const [content, setContent] = useState(initialContent)

  useEffect(() => {
    setContent(initialContent)
  }, [initialContent])

  const handleFormSubmit = () => {
    const trimmedContent = content.trim()
    if (trimmedContent) {
      onSubmit(trimmedContent)
      onClose()
    }
  }

  return (
    <Dialog
      open={true}
      onClose={onClose}
      title={title}
      confirmText={confirmText}
      onConfirm={handleFormSubmit}
      confirmDisabled={!content.trim() || loading}
      loading={loading}
      maxWidth="sm"
    >
      <TextField
        autoFocus
        margin="dense"
        id="assumption-content"
        label="Assumption Content"
        type="text"
        fullWidth
        multiline
        rows={4}
        variant="outlined"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Enter your assumption..."
        required
      />
    </Dialog>
  )
}

export default CreateAssumption
