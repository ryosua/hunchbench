import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import TwoHourValidation from './TwoHourValidation'

vi.mock('./FivePmFramework', () => ({
  default: ({ ideaId, canvasId }: { ideaId: string; canvasId: string }) => (
    <div data-testid="five-pm">{`${ideaId} ${canvasId}`}</div>
  ),
}))

describe('TwoHourValidation', () => {
  it('shows the 5 PM framework step for the idea', () => {
    render(<TwoHourValidation ideaId="idea-1" canvasId="canvas-1" />)

    expect(screen.getByRole('tab', { name: '1. 5 PM Framework' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(screen.getByTestId('five-pm')).toHaveTextContent('idea-1 canvas-1')
  })

  it('shows keyword planning as a step that is not available yet', () => {
    render(<TwoHourValidation ideaId="idea-1" canvasId="canvas-1" />)

    expect(screen.getByRole('tab', { name: '2. Keyword Planning (coming soon)' })).toBeDisabled()
  })
})
