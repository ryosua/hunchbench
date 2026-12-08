import { Typography } from '@mui/material'
import Dialog from 'domains/core/components/Dialog'

type TestCardDeleteDialogProps = {
  open: boolean
  loading: boolean
  onClose: () => void
  onConfirm: () => void
}

const TestCardDeleteDialog = ({ open, loading, onClose, onConfirm }: TestCardDeleteDialogProps) => (
  <Dialog
    open={open}
    onClose={onClose}
    title="Confirm Deletion"
    confirmText="Delete"
    onConfirm={onConfirm}
    loading={loading}
    destructive
  >
    <Typography color="text.secondary">
      Are you sure you want to delete this test card? This action cannot be undone.
    </Typography>
  </Dialog>
)

export default TestCardDeleteDialog
