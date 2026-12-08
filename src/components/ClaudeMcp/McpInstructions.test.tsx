import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import McpInstructions from './McpInstructions'

describe('McpInstructions', () => {
  it('shows the setup steps', () => {
    render(<McpInstructions />)

    expect(screen.getByRole('heading', { name: '1. Connect Claude Desktop' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2. Restart Claude Desktop' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '3. Ask Claude about your idea' })
    ).toBeInTheDocument()
  })

  it('has no hand-edited config to copy', () => {
    render(<McpInstructions />)

    expect(screen.queryByLabelText('MCP config')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy MCP config' })).not.toBeInTheDocument()
  })

  it('uses the current idea name in the example prompt', () => {
    render(<McpInstructions ideaName="Coffee Startup" />)

    expect(screen.getByLabelText('example prompt')).toHaveTextContent(
      'Using hunchbench, find the riskiest assumptions for the "Coffee Startup" idea'
    )
  })

  it('warns that MCP changes skip the review step', () => {
    render(<McpInstructions />)

    expect(screen.getByRole('alert')).toHaveTextContent('saved immediately')
  })
})
