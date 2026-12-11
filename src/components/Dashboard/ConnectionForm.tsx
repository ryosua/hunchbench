import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { Alert, Box, Button, CircularProgress, TextField, Typography } from '@mui/material'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import {
  CREATE_ANALYTICS_CONNECTION,
  GET_ANALYTICS_CONNECTIONS,
  TEST_ANALYTICS_CONNECTION_SETTINGS,
  UPDATE_ANALYTICS_CONNECTION,
} from '../../graphql/analytics'
import type {
  AnalyticsConnection,
  AnalyticsConnectionInput,
  AnalyticsProviderInfo,
} from '../../graphql/analyticsTypes'
import ProviderMark from '../Analytics/ProviderMark'
import ErrorAlert from 'domains/core/components/ErrorAlert'
import { reportError } from 'domains/core/errors/reportError'
import { sourceErrorMessage } from 'domains/core/errors/sourceErrorMessage'
import { toUserMessage } from 'domains/core/errors/userMessage'

type ConnectionFormProps = {
  ideaId: string
  provider: AnalyticsProviderInfo
  connection?: AnalyticsConnection
  onDone: () => void
  onCancel: () => void
}

type TestResponse = { ok: boolean; message: string; errorKind?: string | null }

type TestResult = { ok: boolean; message: string }

const ConnectionForm = ({
  ideaId,
  provider,
  connection,
  onDone,
  onCancel,
}: ConnectionFormProps) => {
  const [name, setName] = useState(connection?.name ?? '')
  const [config, setConfig] = useState<Record<string, string>>(
    Object.fromEntries((connection?.config ?? []).map((entry) => [entry.key, entry.value]))
  )
  const [secret, setSecret] = useState('')
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const refetch = {
    refetchQueries: [{ query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId } }],
  }
  const [createConnection, { loading: creating, error: createError }] = useMutation(
    CREATE_ANALYTICS_CONNECTION,
    refetch
  )
  const [updateConnection, { loading: updating, error: updateError }] = useMutation(
    UPDATE_ANALYTICS_CONNECTION,
    refetch
  )
  const [testSettings, { loading: testing }] = useMutation<{
    testAnalyticsConnectionSettings: TestResponse
  }>(TEST_ANALYTICS_CONNECTION_SETTINGS)

  const resultOf = (response: TestResponse): TestResult => {
    if (response.ok) return { ok: true, message: response.message }
    reportError(response.message, { where: 'connection test', operation: provider.label })
    return {
      ok: false,
      message: sourceErrorMessage({ kind: response.errorKind ?? 'other', provider: provider.label })
        .message,
    }
  }

  const input = (): AnalyticsConnectionInput => ({
    provider: provider.key,
    name: name.trim(),
    config: provider.configFields.map((field) => ({
      key: field.key,
      value: config[field.key]?.trim() ?? '',
    })),
    secret: secret.trim() || null,
  })

  const missingRequired =
    !name.trim() ||
    provider.configFields.some((field) => field.required && !config[field.key]?.trim()) ||
    Boolean(provider.secretField?.required && !connection?.hasSecret && !secret.trim())

  const handleTest = async () => {
    setTestResult(null)
    try {
      const result = await testSettings({
        variables: { ideaId, id: connection?.id ?? null, input: input() },
      })
      const response = result.data?.testAnalyticsConnectionSettings
      setTestResult(response ? resultOf(response) : null)
    } catch (error) {
      reportError(error, { where: 'connection test', operation: provider.label })
      setTestResult({ ok: false, message: toUserMessage(error, { action: 'load' }).message })
    }
  }

  const handleSave = async () => {
    try {
      if (connection) {
        await updateConnection({ variables: { id: connection.id, input: input() } })
      } else {
        await createConnection({ variables: { ideaId, input: input() } })
      }
      onDone()
    } catch {
      return
    }
  }

  const saveError = createError ?? updateError
  const saving = creating || updating

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <ProviderMark provider={provider.key} size={30} />
        <Typography variant="subtitle1" component="h3">
          {connection ? `Edit ${provider.label}` : `Add ${provider.label}`}
        </Typography>
      </Box>
      <TextField
        label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="e.g. example.com"
        required
        autoFocus
      />
      {provider.configFields.map((field) => (
        <TextField
          key={field.key}
          label={field.label}
          value={config[field.key] ?? ''}
          onChange={(event) => setConfig({ ...config, [field.key]: event.target.value })}
          placeholder={field.placeholder}
          helperText={field.helperText}
          required={field.required}
        />
      ))}
      {provider.secretField && (
        <TextField
          label={provider.secretField.label}
          type="password"
          autoComplete="off"
          value={secret}
          onChange={(event) => setSecret(event.target.value)}
          placeholder={
            connection?.hasSecret
              ? 'Token saved. Paste a new one to replace it.'
              : provider.secretField.placeholder
          }
          helperText={provider.secretField.helperText}
          required={provider.secretField.required && !connection?.hasSecret}
        />
      )}
      {provider.setupHint && (
        <Alert
          severity="info"
          icon={<InfoOutlinedIcon fontSize="small" />}
          sx={{ overflowWrap: 'anywhere' }}
        >
          {provider.setupHint}
        </Alert>
      )}
      {testResult && (
        <Alert severity={testResult.ok ? 'success' : 'error'} sx={{ whiteSpace: 'pre-wrap' }}>
          {testResult.message}
        </Alert>
      )}
      <ErrorAlert error={saveError} action="save" />
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <Button
          variant="outlined"
          color="inherit"
          onClick={handleTest}
          disabled={missingRequired || testing}
          startIcon={testing ? <CircularProgress size={14} color="inherit" /> : null}
        >
          Test connection
        </Button>
        <Box sx={{ flexGrow: 1 }} />
        <Button color="inherit" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={missingRequired || saving}
          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
        >
          Save
        </Button>
      </Box>
    </Box>
  )
}

export default ConnectionForm
