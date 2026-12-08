import { Typography } from '@mui/material'
import Dialog from 'domains/core/components/Dialog'

type DeleteConfirmationDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  loading: boolean
  hasTestCards: boolean
}

const DeleteConfirmationDialog = ({
  open,
  onClose,
  onConfirm,
  loading,
  hasTestCards,
}: DeleteConfirmationDialogProps) => {
  return (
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
        {hasTestCards
          ? 'Deleting this assumption will also permanently delete all of its associated test cards. Are you sure you want to continue?'
          : 'Are you sure you want to delete this assumption?'}
      </Typography>
    </Dialog>
  )
}

export default DeleteConfirmationDialog
