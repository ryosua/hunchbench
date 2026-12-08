import { useState } from 'react'
import { Alert, Box, Button, Typography } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { surface } from 'theme/tokens'
import type { DesktopBridge } from '../../desktop/bridge'
import ConnectClaudeDesktop from './ConnectClaudeDesktop'

type McpInstructionsProps = {
  ideaName?: string
  bridge?: DesktopBridge
}

type CodeBlockProps = {
  code: string
  label: string
}

const CodeBlock = ({ code, label }: CodeBlockProps) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
  }

  return (
    <Box sx={{ position: 'relative', my: 1 }}>
      <Box
        component="pre"
        aria-label={label}
        sx={{
          m: 0,
          p: 1.5,
          pr: 10,
          bgcolor: surface.sunken,
          borderRadius: '8px',
          fontSize: 12,
          lineHeight: 1.6,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
        }}
      >
        {code}
      </Box>
      <Button
        size="small"
        startIcon={<ContentCopyIcon fontSize="small" />}
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        color="inherit"
        sx={{ position: 'absolute', top: 4, right: 4, color: 'text.secondary' }}
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </Box>
  )
}

const Step = ({ number, title }: { number: number; title: string }) => (
  <Typography variant="subtitle2" component="h3" sx={{ mt: 2.5, fontWeight: 600 }}>
    {number}. {title}
  </Typography>
)

const McpInstructions = ({ ideaName, bridge }: McpInstructionsProps) => (
  <Box>
    <Typography variant="body2" color="text.secondary">
      Connect Claude Desktop to Hunchbench so Claude can read and edit your ideas and their lean
      canvases directly. Claude supplies the model, so no API keys are needed, and the tools work
      even while this window is closed.
    </Typography>

    <Step number={1} title="Connect Claude Desktop" />
    <ConnectClaudeDesktop bridge={bridge} />

    <Step number={2} title="Restart Claude Desktop" />
    <Typography variant="body2">
      Quit and reopen Claude Desktop. The hunchbench tools appear under the tools menu in the chat
      input.
    </Typography>

    <Step number={3} title="Ask Claude about your idea" />
    <Typography variant="body2">Refer to ideas by name. For example:</Typography>
    <CodeBlock
      label="example prompt"
      code={`Using hunchbench, find the riskiest assumptions for the "${ideaName ?? 'My Idea'}" idea and add a test card for the top one.`}
    />

    <Alert severity="warning" sx={{ mt: 2.5 }}>
      Changes made through MCP are saved immediately. Claude Desktop asks before running each tool
      unless you choose to always allow it. Deleting a whole idea is not available through MCP.
    </Alert>
  </Box>
)

export default McpInstructions
