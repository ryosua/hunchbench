import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'
import { Typography } from '@mui/material'
import Dialog from './Dialog'

type UnsavedChangesGuardProps = {
  when: boolean
}

const UnsavedChangesGuard = ({ when }: UnsavedChangesGuardProps) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname
  )

  useEffect(() => {
    if (!when) {
      return
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  return (
    <Dialog
      open={blocker.state === 'blocked'}
      onClose={() => blocker.reset?.()}
      title="Leave without saving?"
      cancelText="Keep Editing"
      confirmText="Leave Without Saving"
      onConfirm={() => blocker.proceed?.()}
      destructive
      maxWidth="xs"
    >
      <Typography variant="body2">
        You have changes that are not saved. If you leave now, they will be lost.
      </Typography>
    </Dialog>
  )
}

export default UnsavedChangesGuard
