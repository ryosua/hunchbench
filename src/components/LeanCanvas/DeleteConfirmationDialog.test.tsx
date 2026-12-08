import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import DeleteConfirmationDialog from './DeleteConfirmationDialog'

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

describe('DeleteConfirmationDialog', () => {
  const user = userEvent.setup()
  const mockOnClose = vi.fn()
  const mockOnConfirm = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should not render when open is false', () => {
    render(
      <DeleteConfirmationDialog
        open={false}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={false}
      />
    )

    expect(screen.queryByTestId('mock-dialog')).not.toBeInTheDocument()
  })

  it('should render dialog with standard message when hasTestCards is false', () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={false}
      />
    )

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Confirm Deletion' })).toBeInTheDocument()
    expect(screen.getByText('Are you sure you want to delete this assumption?')).toBeInTheDocument()
  })

  it('should render dialog with warning message when hasTestCards is true', () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={true}
      />
    )

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Deleting this assumption will also permanently delete all of its associated test cards. Are you sure you want to continue?'
      )
    ).toBeInTheDocument()
  })

  it('should call onConfirm when confirm button is clicked', async () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={false}
      />
    )

    await user.click(screen.getByTestId('confirm-button'))

    expect(mockOnConfirm).toHaveBeenCalledTimes(1)
    expect(mockOnClose).not.toHaveBeenCalled()
  })

  it('should call onClose when cancel button is clicked', async () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={false}
      />
    )

    await user.click(screen.getByTestId('cancel-button'))

    expect(mockOnClose).toHaveBeenCalledTimes(1)
    expect(mockOnConfirm).not.toHaveBeenCalled()
  })

  it('should disable confirm button when loading is true', () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={true}
        hasTestCards={false}
      />
    )

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('should show delete text when not loading', () => {
    render(
      <DeleteConfirmationDialog
        open={true}
        onClose={mockOnClose}
        onConfirm={mockOnConfirm}
        loading={false}
        hasTestCards={false}
      />
    )

    expect(screen.getByTestId('confirm-button')).toBeEnabled()
    expect(screen.getByText('Delete')).toBeInTheDocument()
  })
})
