import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import DeleteIdeaDialog from './DeleteIdeaDialog'

type MockDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  confirmText?: string
  onConfirm?: () => void
  loading?: boolean
  children: ReactNode
}

vi.mock('../../domains/core/components/Dialog', () => ({
  default: ({
    open,
    onClose,
    title,
    confirmText,
    onConfirm,
    loading,
    children,
  }: MockDialogProps) => {
    if (!open) return null
    return (
      <div data-testid="mock-dialog">
        <h2>{title}</h2>
        <div>{children}</div>
        <button onClick={onConfirm} disabled={loading} data-testid="confirm-button">
          {loading ? 'Loading...' : confirmText}
        </button>
        <button onClick={onClose} data-testid="cancel-button">
          Cancel
        </button>
      </div>
    )
  },
}))

describe('DeleteIdeaDialog', () => {
  const user = userEvent.setup()
  const handleClose = vi.fn()
  const handleConfirm = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders dialog content with idea name', () => {
    render(
      <DeleteIdeaDialog
        open
        onClose={handleClose}
        onConfirm={handleConfirm}
        loading={false}
        ideaName="Product Launch"
      />
    )

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Delete Idea' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Deleting "Product Launch" will remove its lean canvas with all of its sections, assumptions, and test cards. This action cannot be undone.'
      )
    ).toBeInTheDocument()
  })

  it('renders generic message when idea name is missing', () => {
    render(
      <DeleteIdeaDialog open onClose={handleClose} onConfirm={handleConfirm} loading={false} />
    )

    expect(
      screen.getByText(
        'Deleting this idea will remove its lean canvas with all of its sections, assumptions, and test cards. This action cannot be undone.'
      )
    ).toBeInTheDocument()
  })

  it('calls onConfirm when delete is clicked', async () => {
    render(
      <DeleteIdeaDialog open onClose={handleClose} onConfirm={handleConfirm} loading={false} />
    )

    await user.click(screen.getByTestId('confirm-button'))

    expect(handleConfirm).toHaveBeenCalledTimes(1)
    expect(handleClose).not.toHaveBeenCalled()
  })

  it('calls onClose when cancel is clicked', async () => {
    render(
      <DeleteIdeaDialog open onClose={handleClose} onConfirm={handleConfirm} loading={false} />
    )

    await user.click(screen.getByTestId('cancel-button'))

    expect(handleClose).toHaveBeenCalledTimes(1)
    expect(handleConfirm).not.toHaveBeenCalled()
  })

  it('disables confirm button while loading', () => {
    render(<DeleteIdeaDialog open onClose={handleClose} onConfirm={handleConfirm} loading />)

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })
})
