import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ClaudeDesktopStatus, DesktopBridge } from '../../desktop/bridge'
import ConnectClaudeDesktop from './ConnectClaudeDesktop'

const configPath = '/Users/me/Library/Application Support/Claude/claude_desktop_config.json'

const status = (overrides: Partial<ClaudeDesktopStatus> = {}): ClaudeDesktopStatus => ({
  configPath,
  claudeInstalled: true,
  connected: false,
  otherCommand: null,
  preview: '{\n  "mcpServers": {\n    "hunchbench": {}\n  }\n}',
  ...overrides,
})

const bridgeWith = (
  statuses: ClaudeDesktopStatus[],
  connect: DesktopBridge['claudeDesktop']['connect'] = vi.fn(async () => ({
    configPath,
    backupPath: `${configPath}.bak`,
  }))
): DesktopBridge => {
  const status = vi.fn()
  statuses.forEach((value) => status.mockResolvedValueOnce(value))
  return {
    claudeDesktop: { status, connect },
    database: { backUp: vi.fn(), restore: vi.fn() },
  }
}

describe('ConnectClaudeDesktop', () => {
  it('shows what it will add to the Claude Desktop config before connecting', async () => {
    render(<ConnectClaudeDesktop bridge={bridgeWith([status()])} />)

    expect(await screen.findByLabelText('Claude Desktop config change')).toHaveTextContent(
      '"hunchbench"'
    )
    expect(
      screen.getByText(new RegExp(`adds a hunchbench entry to ${configPath}`))
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Connect to Claude Desktop' })).toBeEnabled()
  })

  it('connects and asks to restart Claude Desktop', async () => {
    const user = userEvent.setup()
    const bridge = bridgeWith([status(), status({ connected: true })])
    render(<ConnectClaudeDesktop bridge={bridge} />)

    await user.click(await screen.findByRole('button', { name: 'Connect to Claude Desktop' }))

    expect(bridge.claudeDesktop.connect).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Connected. Quit and reopen Claude Desktop'
    )
    expect(screen.getByRole('alert')).toHaveTextContent(`${configPath}.bak`)
  })

  it('says when Claude Desktop is already connected', async () => {
    render(<ConnectClaudeDesktop bridge={bridgeWith([status({ connected: true })])} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Claude Desktop is connected to this app'
    )
    expect(
      screen.queryByRole('button', { name: 'Connect to Claude Desktop' })
    ).not.toBeInTheDocument()
  })

  it('warns that connecting replaces an entry pointing somewhere else', async () => {
    render(
      <ConnectClaudeDesktop
        bridge={bridgeWith([status({ otherCommand: 'node /old/server/dist/mcp/index.js' })])}
      />
    )

    expect(await screen.findByText(/points somewhere else/)).toHaveTextContent(
      'node /old/server/dist/mcp/index.js'
    )
  })

  it('mentions when Claude Desktop is not installed', async () => {
    render(<ConnectClaudeDesktop bridge={bridgeWith([status({ claudeInstalled: false })])} />)

    expect(await screen.findByText(/doesn.t seem to be installed/)).toBeInTheDocument()
  })

  it('shows why connecting failed', async () => {
    const user = userEvent.setup()
    const bridge = bridgeWith([status()], vi.fn().mockRejectedValue(new Error('EACCES')))
    render(<ConnectClaudeDesktop bridge={bridge} />)

    await user.click(await screen.findByRole('button', { name: 'Connect to Claude Desktop' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't connect Claude Desktop. Something went wrong. Please try again."
    )
    expect(screen.getByRole('alert')).not.toHaveTextContent('EACCES')
  })

  it('points to the desktop app and the dev command outside the desktop app', () => {
    render(<ConnectClaudeDesktop bridge={undefined} />)

    expect(screen.getByText(/Open the Hunchbench desktop app/)).toBeInTheDocument()
    expect(screen.getByLabelText('development commands')).toHaveTextContent('yarn mcp:use-dev')
    expect(
      screen.queryByRole('button', { name: 'Connect to Claude Desktop' })
    ).not.toBeInTheDocument()
  })
})
