import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import TestCardDeleteDialog from './TestCardDeleteDialog'

type MockDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  confirmText?: string
  onConfirm?: () => void
  loading?: boolean
  children: ReactNode
}

vi.mock('domains/core/components/Dialog', () => ({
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

describe('TestCardDeleteDialog', () => {
  const user = userEvent.setup()
  const mockOnClose = vi.fn()
  const mockOnConfirm = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should not render when open is false', () => {
    render(
      <TestCardDeleteDialog
        open={false}
        loading={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    expect(screen.queryByTestId('mock-dialog')).not.toBeInTheDocument()
  })

  it('should render dialog with correct content when open is true', () => {
    render(
      <TestCardDeleteDialog
        open={true}
        loading={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Confirm Deletion' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Are you sure you want to delete this test card? This action cannot be undone.'
      )
    ).toBeInTheDocument()
    expect(screen.getByTestId('confirm-button')).toBeInTheDocument()
    expect(screen.getByTestId('cancel-button')).toBeInTheDocument()
  })

  it('should call onConfirm when delete button is clicked', async () => {
    render(
      <TestCardDeleteDialog
        open={true}
        loading={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    await user.click(screen.getByTestId('confirm-button'))

    expect(mockOnConfirm).toHaveBeenCalledTimes(1)
    expect(mockOnClose).not.toHaveBeenCalled()
  })

  it('should call onClose when cancel button is clicked', async () => {
    render(
      <TestCardDeleteDialog
        open={true}
        loading={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    await user.click(screen.getByTestId('cancel-button'))

    expect(mockOnClose).toHaveBeenCalledTimes(1)
    expect(mockOnConfirm).not.toHaveBeenCalled()
  })

  it('should show loading state when loading is true', () => {
    render(
      <TestCardDeleteDialog
        open={true}
        loading={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('should show delete text when not loading', () => {
    render(
      <TestCardDeleteDialog
        open={true}
        loading={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
      />
    )

    expect(screen.getByTestId('confirm-button')).toBeEnabled()
    expect(screen.getByText('Delete')).toBeInTheDocument()
  })
})
