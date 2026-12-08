import { useState } from 'react'
import { Alert, Box, Button, Typography } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { surface } from 'theme/tokens'

type McpInstructionsProps = {
  graphqlUrl: string
  ideaName?: string
}

type CodeBlockProps = {
  code: string
  label: string
}

const buildMcpConfig = (graphqlUrl: string) =>
  JSON.stringify(
    {
      mcpServers: {
        hunchbench: {
          command: 'node',
          args: ['/absolute/path/to/hunchbench/server/dist/mcp/index.js'],
          env: { GRAPHQL_URL: graphqlUrl },
        },
      },
    },
    null,
    2
  )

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

const McpInstructions = ({ graphqlUrl, ideaName }: McpInstructionsProps) => (
  <Box>
    <Typography variant="body2" color="text.secondary">
      Connect Claude Desktop (or any MCP client) to this app so Claude can read and edit your ideas
      and their lean canvases directly. Claude supplies the model, so no API keys are needed.
    </Typography>

    <Step number={1} title="Install it" />
    <Typography variant="body2">From the root of the hunchbench repository, run:</Typography>
    <CodeBlock label="install commands" code={'cd server\nyarn\nyarn build\nyarn mcp:use-dev'} />
    <Typography variant="body2">
      This builds the MCP server and adds it to Claude Desktop and Claude Code with the right paths
      filled in. Your other MCP servers and settings are kept, and the previous Claude Desktop
      config is saved as claude_desktop_config.json.bak. Run it again any time you move the
      repository or switch Node versions.
    </Typography>

    <Step number={2} title="Restart Claude Desktop" />
    <Typography variant="body2">
      Quit and reopen Claude Desktop. The hunchbench tools appear under the tools menu in the chat
      input. In Claude Code, start a new session. Keep this app&rsquo;s API running while you use
      them.
    </Typography>

    <Step number={3} title="Ask Claude about your idea" />
    <Typography variant="body2">Refer to ideas by name. For example:</Typography>
    <CodeBlock
      label="example prompt"
      code={`Using hunchbench, find the riskiest assumptions for the "${ideaName ?? 'My Idea'}" idea and add a test card for the top one.`}
    />

    <Typography variant="subtitle2" component="h3" sx={{ mt: 3, fontWeight: 600 }}>
      Setting it up by hand
    </Typography>
    <Typography variant="body2">
      In Claude Desktop, open Settings → Developer → Edit Config and add this under mcpServers,
      replacing the path with the absolute path to your checkout. Run yarn build in the server
      folder first.
    </Typography>
    <CodeBlock label="MCP config" code={buildMcpConfig(graphqlUrl)} />
    <Typography variant="caption" color="text.secondary" component="p">
      The config file lives at ~/Library/Application Support/Claude/claude_desktop_config.json on
      macOS and %APPDATA%\Claude\claude_desktop_config.json on Windows.
    </Typography>

    <Alert severity="warning" sx={{ mt: 2.5 }}>
      Changes made through MCP are saved immediately. Claude Desktop asks before running each tool
      unless you choose to always allow it. Deleting a whole idea is not available through MCP.
    </Alert>
  </Box>
)

export default McpInstructions
