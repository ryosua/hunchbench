import { useState } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { desktopBridge, type DesktopBridge } from '../../desktop/bridge'

type DatabaseSettingsProps = {
  bridge?: DesktopBridge
}

type Outcome = { severity: 'success' | 'error'; message: string } | null

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const DatabaseSettings = ({ bridge = desktopBridge() }: DatabaseSettingsProps) => {
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [busy, setBusy] = useState(false)

  if (!bridge) {
    return null
  }

  const run = async (action: () => Promise<Outcome>) => {
    setBusy(true)
    setOutcome(null)
    try {
      setOutcome(await action())
    } catch (error) {
      setOutcome({ severity: 'error', message: messageOf(error) })
    } finally {
      setBusy(false)
    }
  }

  const handleBackUp = () =>
    run(async () => {
      const file = await bridge.database.backUp()
      return file ? { severity: 'success', message: `Backed up to ${file}` } : null
    })

  const handleRestore = () =>
    run(async () => {
      await bridge.database.restore()
      return null
    })

  return (
    <Box component="section" aria-labelledby="database-heading">
      <Typography id="database-heading" variant="h6" component="h2" gutterBottom>
        Data
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Everything is kept in one file on this computer. A backup is a copy of it you can restore
        later. Restoring replaces your current data, after saving a copy of it, and restarts
        Hunchbench.
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={handleBackUp} disabled={busy}>
          Back up database
        </Button>
        <Button variant="outlined" color="warning" onClick={handleRestore} disabled={busy}>
          Restore from backup
        </Button>
      </Stack>
      {outcome && (
        <Alert severity={outcome.severity} sx={{ mt: 1.5 }}>
          {outcome.message}
        </Alert>
      )}
    </Box>
  )
}

export default DatabaseSettings
