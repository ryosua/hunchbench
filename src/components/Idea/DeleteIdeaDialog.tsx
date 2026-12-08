import { Typography } from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'

type DeleteIdeaDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  loading: boolean
  ideaName?: string
}

const DeleteIdeaDialog = ({
  open,
  onClose,
  onConfirm,
  loading,
  ideaName,
}: DeleteIdeaDialogProps) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Delete Idea"
      confirmText="Delete"
      onConfirm={onConfirm}
      loading={loading}
      destructive
    >
      <Typography color="text.secondary">
        Deleting {ideaName ? `"${ideaName}"` : 'this idea'} will remove its lean canvas with all of
        its sections, assumptions, and test cards. This action cannot be undone.
      </Typography>
    </Dialog>
  )
}

export default DeleteIdeaDialog
