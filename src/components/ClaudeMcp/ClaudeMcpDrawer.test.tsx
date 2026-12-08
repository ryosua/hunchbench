import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import ClaudeMcpDrawer from './ClaudeMcpDrawer'

describe('ClaudeMcpDrawer', () => {
  it('shows the MCP setup instructions', () => {
    render(<ClaudeMcpDrawer open onClose={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Use with Claude (MCP)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '1. Connect Claude Desktop' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('uses the idea name in the example prompt', () => {
    render(<ClaudeMcpDrawer open onClose={vi.fn()} ideaName="Coffee Shop" />)

    expect(screen.getByLabelText('example prompt')).toHaveTextContent('"Coffee Shop" idea')
  })

  it('calls onClose when the close button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<ClaudeMcpDrawer open onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Close Use with Claude' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
