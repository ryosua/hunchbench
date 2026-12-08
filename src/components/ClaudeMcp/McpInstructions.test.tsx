import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect } from 'vitest'
import McpInstructions from './McpInstructions'

describe('McpInstructions', () => {
  it('shows the setup steps', () => {
    render(<McpInstructions graphqlUrl="http://localhost:4000/" />)

    expect(screen.getByRole('heading', { name: '1. Install it' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2. Restart Claude Desktop' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '3. Ask Claude about your idea' })
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Setting it up by hand' })).toBeInTheDocument()
  })

  it('installs with a single command', () => {
    render(<McpInstructions graphqlUrl="http://localhost:4000/" />)

    expect(screen.getByLabelText('install commands')).toHaveTextContent('yarn mcp:install')
  })

  it('points the MCP config at the API url', () => {
    render(<McpInstructions graphqlUrl="https://api.example.com/" />)

    const config = JSON.parse(screen.getByLabelText('MCP config').textContent ?? '')

    expect(config.mcpServers.hunchbench.env.GRAPHQL_URL).toBe('https://api.example.com/')
    expect(config.mcpServers.hunchbench.args[0]).toMatch(/server\/dist\/mcp\/index\.js$/)
  })

  it('uses the current idea name in the example prompt', () => {
    render(<McpInstructions graphqlUrl="http://localhost:4000/" ideaName="Coffee Startup" />)

    expect(screen.getByLabelText('example prompt')).toHaveTextContent(
      'Using hunchbench, find the riskiest assumptions for the "Coffee Startup" idea'
    )
  })

  it('warns that MCP changes skip the review step', () => {
    render(<McpInstructions graphqlUrl="http://localhost:4000/" />)

    expect(screen.getByRole('alert')).toHaveTextContent('saved immediately')
  })

  it('copies the MCP config to the clipboard', async () => {
    const user = userEvent.setup()
    render(<McpInstructions graphqlUrl="http://localhost:4000/" />)

    await user.click(screen.getByRole('button', { name: 'Copy MCP config' }))

    expect(await navigator.clipboard.readText()).toContain(
      '"GRAPHQL_URL": "http://localhost:4000/"'
    )
    expect(screen.getByRole('button', { name: 'Copy MCP config' })).toHaveTextContent('Copied')
  })
})
