import { useEffect } from 'react'
import { Alert, Box, Button, type AlertColor, type SxProps, type Theme } from '@mui/material'
import { Link as RouterLink, useInRouterContext } from 'react-router-dom'
import { reportError } from '../errors/reportError'
import { sourceErrorMessage, type SourceErrorLike } from '../errors/sourceErrorMessage'
import {
  toUserMessage,
  type ErrorAction,
  type UserMessage,
  type UserMessageAction,
} from '../errors/userMessage'

type MessageAlertProps = {
  userMessage: UserMessage
  label?: string
  severity?: AlertColor
  sx?: SxProps<Theme>
}

const ActionButton = ({ action }: { action: UserMessageAction }) => {
  const inRouter = useInRouterContext()
  return inRouter ? (
    <Button color="inherit" size="small" component={RouterLink} to={action.href}>
      {action.label}
    </Button>
  ) : (
    <Button color="inherit" size="small" href={action.href}>
      {action.label}
    </Button>
  )
}

const MessageAlert = ({ userMessage, label, severity = 'error', sx }: MessageAlertProps) => (
  <Alert
    severity={severity}
    sx={sx}
    action={userMessage.action ? <ActionButton action={userMessage.action} /> : undefined}
  >
    {label && <strong>{label}. </strong>}
    {userMessage.message}
    {userMessage.reference && (
      <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', opacity: 0.8, mt: 0.5 }}>
        Reference: {userMessage.reference}
      </Box>
    )}
  </Alert>
)

type ErrorAlertProps = {
  error: unknown
  action?: ErrorAction
  label?: string
  where?: string
  sx?: SxProps<Theme>
}

/** Shows a plain-language message for an error and logs the raw error for debugging. */
const ErrorAlert = ({ error, action, label, where, sx }: ErrorAlertProps) => {
  useEffect(() => {
    if (error) reportError(error, { where })
  }, [error, where])

  if (!error) return null
  return <MessageAlert userMessage={toUserMessage(error, { action })} label={label} sx={sx} />
}

type SourceErrorAlertProps = {
  error: SourceErrorLike
  label?: string
  sx?: SxProps<Theme>
}

export const SourceErrorAlert = ({ error, label, sx }: SourceErrorAlertProps) => {
  const { kind, message, provider } = error
  useEffect(() => {
    reportError(message ?? kind, { where: provider ?? 'data source' })
  }, [kind, message, provider])

  return (
    <MessageAlert
      userMessage={sourceErrorMessage(error)}
      label={label}
      severity={kind === 'notConfigured' ? 'info' : 'error'}
      sx={sx}
    />
  )
}

export default ErrorAlert
