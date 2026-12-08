import {
  Dialog as MuiDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Button,
  IconButton,
  SxProps,
  Theme,
  CircularProgress,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { ReactNode } from 'react'

type DialogProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  confirmText?: string
  onConfirm?: () => void
  cancelText?: string
  hideActions?: boolean
  confirmDisabled?: boolean
  loading?: boolean
  destructive?: boolean
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | false
  fullWidth?: boolean
  contentSx?: SxProps<Theme>
  actionsSx?: SxProps<Theme>
}

const Dialog = ({
  open,
  onClose,
  title,
  children,
  confirmText,
  onConfirm,
  cancelText = 'Cancel',
  hideActions = false,
  confirmDisabled = false,
  maxWidth = 'sm',
  fullWidth = true,
  contentSx,
  actionsSx,
  loading = false,
  destructive = false,
}: DialogProps) => {
  const handleConfirm = () => {
    if (onConfirm && !loading) {
      onConfirm()
    }
  }

  return (
    <MuiDialog open={open} onClose={onClose} fullWidth={fullWidth} maxWidth={maxWidth}>
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          pt: 2.5,
          pb: 1.5,
          pl: 3,
          pr: 2,
        }}
      >
        <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere', pt: 0.25 }}>
          {title}
        </Box>
        <IconButton
          aria-label="close"
          size="small"
          onClick={onClose}
          sx={{ flexShrink: 0, color: 'text.secondary' }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={contentSx}>{children}</DialogContent>
      {!hideActions && (
        <DialogActions sx={[{ px: 3, pb: 2.5, pt: 1, gap: 0.5 }, ...[actionsSx ?? []].flat()]}>
          <Button onClick={onClose} disabled={loading} color="inherit">
            {cancelText}
          </Button>
          {confirmText && onConfirm && (
            <Button
              onClick={handleConfirm}
              variant="contained"
              color={destructive ? 'error' : 'primary'}
              disabled={confirmDisabled || loading}
              startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
            >
              {loading ? 'Processing...' : confirmText}
            </Button>
          )}
        </DialogActions>
      )}
    </MuiDialog>
  )
}

export default Dialog
