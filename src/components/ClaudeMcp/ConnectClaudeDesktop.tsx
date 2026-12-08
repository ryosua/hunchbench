import { useEffect, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import {
  desktopBridge,
  type ClaudeDesktopConnection,
  type ClaudeDesktopStatus,
  type DesktopBridge,
} from '../../desktop/bridge'
import { surface } from 'theme/tokens'

type ConnectClaudeDesktopProps = {
  bridge?: DesktopBridge
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const Code = ({ children, label }: { children: string; label: string }) => (
  <Box
    component="pre"
    aria-label={label}
    sx={{
      m: 0,
      my: 1,
      p: 1.5,
      bgcolor: surface.sunken,
      borderRadius: '8px',
      fontSize: 12,
      lineHeight: 1.6,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
    }}
  >
    {children}
  </Box>
)

const OutsideDesktopApp = () => (
  <>
    <Typography variant="body2">
      Open the Hunchbench desktop app and use Connect to Claude Desktop here. It sets everything up
      in one click.
    </Typography>
    <Typography variant="body2" sx={{ mt: 1 }}>
      Working from source? Point Claude Desktop at your build from the server folder:
    </Typography>
    <Code label="development commands">{'cd server\nyarn build\nyarn mcp:use-dev'}</Code>
    <Typography variant="caption" color="text.secondary" component="p">
      Using another MCP client? The README has a config example.
    </Typography>
  </>
)

const ConnectClaudeDesktop = ({ bridge = desktopBridge() }: ConnectClaudeDesktopProps) => {
  const [status, setStatus] = useState<ClaudeDesktopStatus | null>(null)
  const [connection, setConnection] = useState<ClaudeDesktopConnection | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    if (!bridge) return
    bridge.claudeDesktop
      .status()
      .then(setStatus)
      .catch((reason: unknown) => setError(messageOf(reason)))
  }, [bridge])

  if (!bridge) {
    return <OutsideDesktopApp />
  }

  const handleConnect = async () => {
    setConnecting(true)
    setError(null)
    try {
      setConnection(await bridge.claudeDesktop.connect())
      setStatus(await bridge.claudeDesktop.status())
    } catch (reason) {
      setError(messageOf(reason))
    } finally {
      setConnecting(false)
    }
  }

  if (connection) {
    return (
      <Alert severity="success">
        Connected. Quit and reopen Claude Desktop to load the Hunchbench tools.
        {connection.backupPath && ` Your previous config is saved as ${connection.backupPath}.`}
      </Alert>
    )
  }

  if (error) {
    return <Alert severity="error">Could not connect Claude Desktop: {error}</Alert>
  }

  if (!status) {
    return <CircularProgress size={20} aria-label="Checking Claude Desktop" />
  }

  if (status.connected) {
    return (
      <Alert severity="success">
        Claude Desktop is connected to this app. Restart Claude Desktop if the Hunchbench tools are
        missing.
      </Alert>
    )
  }

  return (
    <>
      {!status.claudeInstalled && (
        <Alert severity="info" sx={{ mb: 1 }}>
          Claude Desktop doesn&rsquo;t seem to be installed yet. Install it, or connect anyway and
          it will pick this up when you do.
        </Alert>
      )}
      {status.otherCommand && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Claude Desktop&rsquo;s Hunchbench entry points somewhere else ({status.otherCommand}).
          Connecting replaces it.
        </Alert>
      )}
      <Typography variant="body2">
        This adds a hunchbench entry to {status.configPath}, keeping your other MCP servers and
        settings and saving a .bak copy first:
      </Typography>
      <Code label="Claude Desktop config change">{status.preview}</Code>
      <Button variant="contained" onClick={handleConnect} disabled={connecting}>
        Connect to Claude Desktop
      </Button>
    </>
  )
}

export default ConnectClaudeDesktop
