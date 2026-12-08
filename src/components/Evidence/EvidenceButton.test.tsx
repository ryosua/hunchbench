import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import EvidenceButton from './EvidenceButton'

describe('EvidenceButton', () => {
  const user = userEvent.setup()

  it('invites adding evidence when a card has none', async () => {
    const onClick = vi.fn()
    render(<EvidenceButton onClick={onClick} />)

    await user.click(screen.getByRole('button', { name: 'Add evidence' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('shows the evidence count and the suggested verdict', () => {
    render(
      <EvidenceButton
        summary={{ testCardId: 'card-1', count: 2, verdict: 'onTrackToValidate' }}
        onClick={vi.fn()}
      />
    )

    expect(
      screen.getByRole('button', { name: 'Evidence (2): On track to validate' })
    ).toHaveTextContent('2')
  })

  it('leaves out the verdict for cards that are not being tested', () => {
    render(
      <EvidenceButton
        summary={{ testCardId: 'card-1', count: 1, verdict: null }}
        onClick={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: 'Evidence (1)' })).toBeInTheDocument()
  })
})
