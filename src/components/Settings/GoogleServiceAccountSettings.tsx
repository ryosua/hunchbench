import { useState, type ChangeEvent } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import {
  CLEAR_GOOGLE_SERVICE_ACCOUNT,
  GET_GOOGLE_SERVICE_ACCOUNT,
  SAVE_GOOGLE_SERVICE_ACCOUNT,
  type GoogleServiceAccount,
} from '../../graphql/settings'

type ServiceAccountResult = { googleServiceAccount: GoogleServiceAccount }

const statusText = ({ source, clientEmail }: GoogleServiceAccount) => {
  if (source === 'SAVED') return `Using the saved key for ${clientEmail}.`
  if (source === 'ENVIRONMENT') {
    return `Using GOOGLE_SERVICE_ACCOUNT_JSON from the server environment (${clientEmail}). A key saved here takes its place.`
  }
  if (source === 'APPLICATION_DEFAULT') {
    return `Using Application Default Credentials (${clientEmail}). A key saved here takes its place.`
  }
  return 'No Google credentials yet. Google Analytics and Search Console data sources need a service account key.'
}

const GoogleServiceAccountSettings = () => {
  const [keyJson, setKeyJson] = useState('')
  const [savedEmail, setSavedEmail] = useState<string | null>(null)
  const { data, loading, error } = useQuery<ServiceAccountResult>(GET_GOOGLE_SERVICE_ACCOUNT)
  const [saveKey, { loading: saving, error: saveError, reset: resetSave }] = useMutation<{
    saveGoogleServiceAccount: GoogleServiceAccount
  }>(SAVE_GOOGLE_SERVICE_ACCOUNT, {
    update: (cache, { data: result }) =>
      result &&
      cache.writeQuery({
        query: GET_GOOGLE_SERVICE_ACCOUNT,
        data: { googleServiceAccount: result.saveGoogleServiceAccount },
      }),
  })
  const [clearKey, { loading: clearing, error: clearError }] = useMutation<{
    clearGoogleServiceAccount: GoogleServiceAccount
  }>(CLEAR_GOOGLE_SERVICE_ACCOUNT, {
    update: (cache, { data: result }) =>
      result &&
      cache.writeQuery({
        query: GET_GOOGLE_SERVICE_ACCOUNT,
        data: { googleServiceAccount: result.clearGoogleServiceAccount },
      }),
  })

  const account = data?.googleServiceAccount

  const handleKeyChange = (value: string) => {
    setKeyJson(value)
    setSavedEmail(null)
    resetSave()
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      handleKeyChange(await file.text())
    }
    event.target.value = ''
  }

  const handleSave = async () => {
    const result = await saveKey({ variables: { keyJson } }).catch(() => null)
    const saved = result?.data?.saveGoogleServiceAccount
    if (saved) {
      setKeyJson('')
      setSavedEmail(saved.clientEmail)
    }
  }

  const handleRemove = async () => {
    setSavedEmail(null)
    await clearKey().catch(() => null)
  }

  return (
    <Box component="section" aria-labelledby="google-service-account-heading">
      <Typography id="google-service-account-heading" variant="h6" component="h2" gutterBottom>
        Google service account
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Google Analytics and Search Console data sources read your numbers through a service
        account. In Google Cloud, create a service account, add a JSON key, and paste the key file
        here. It is saved encrypted on this computer. Then give the service account read access in
        Google Analytics and Search Console.
      </Typography>

      {loading && <CircularProgress size={20} aria-label="Loading Google credentials" />}
      {error && (
        <Alert severity="error">Could not load the Google credentials: {error.message}</Alert>
      )}
      {account && (
        <Alert
          severity={account.source === 'NONE' ? 'info' : 'success'}
          action={
            account.source === 'SAVED' ? (
              <Button color="inherit" size="small" onClick={handleRemove} disabled={clearing}>
                Remove
              </Button>
            ) : undefined
          }
        >
          {statusText(account)}
        </Alert>
      )}
      {clearError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          Could not remove the key: {clearError.message}
        </Alert>
      )}

      <TextField
        label="Service account key (JSON)"
        value={keyJson}
        onChange={(event) => handleKeyChange(event.target.value)}
        multiline
        minRows={4}
        maxRows={10}
        fullWidth
        placeholder='{ "type": "service_account", ... }'
        sx={{ mt: 2 }}
        slotProps={{
          htmlInput: { spellCheck: false, sx: { fontFamily: 'monospace', fontSize: 12 } },
        }}
      />
      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
        <Button component="label" variant="outlined" startIcon={<UploadFileOutlinedIcon />}>
          Choose key file
          <input
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Key file"
            onChange={handleFile}
          />
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={!keyJson.trim() || saving}>
          Save key
        </Button>
      </Stack>
      {saveError && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {saveError.message}
        </Alert>
      )}
      {savedEmail && (
        <Alert severity="success" sx={{ mt: 1.5 }}>
          Saved. Google data sources now use {savedEmail}.
        </Alert>
      )}
    </Box>
  )
}

export default GoogleServiceAccountSettings
