import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import Dialog from './Dialog'

describe('Dialog Component', () => {
  const mockOnClose = vi.fn()
  const mockOnConfirm = vi.fn()

  const defaultProps = {
    open: true,
    onClose: mockOnClose,
    title: 'Test Dialog Title',
    children: <div>Test Dialog Content</div>,
    confirmText: 'Confirm',
    onConfirm: mockOnConfirm,
  }

  beforeEach(() => {
    // Reset mocks before each test
    vi.clearAllMocks()
  })

  it('renders correctly when open', () => {
    render(<Dialog {...defaultProps} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Test Dialog Title')).toBeInTheDocument()
    expect(screen.getByText('Test Dialog Content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('does not render when open is false', () => {
    render(<Dialog {...defaultProps} open={false} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('calls onClose when the close icon is clicked', async () => {
    render(<Dialog {...defaultProps} />)
    const closeButton = screen.getByLabelText('close')
    await userEvent.click(closeButton)
    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })

  it('calls onClose when the cancel button is clicked', async () => {
    render(<Dialog {...defaultProps} />)
    const cancelButton = screen.getByRole('button', { name: 'Cancel' })
    await userEvent.click(cancelButton)
    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })

  it('calls onConfirm when the confirm button is clicked', async () => {
    render(<Dialog {...defaultProps} />)
    const confirmButton = screen.getByRole('button', { name: 'Confirm' })
    await userEvent.click(confirmButton)
    expect(mockOnConfirm).toHaveBeenCalledTimes(1)
  })

  it('disables the confirm button when confirmDisabled is true', () => {
    render(<Dialog {...defaultProps} confirmDisabled={true} />)
    const confirmButton = screen.getByRole('button', { name: 'Confirm' })
    expect(confirmButton).toBeDisabled()
  })

  it('shows loading state and disables buttons when loading is true', () => {
    render(<Dialog {...defaultProps} loading={true} />)
    const confirmButton = screen.getByRole('button', { name: /processing/i })
    const cancelButton = screen.getByRole('button', { name: 'Cancel' })

    expect(confirmButton).toBeDisabled()
    expect(cancelButton).toBeDisabled()
    expect(screen.getByRole('progressbar')).toBeInTheDocument() // Checks for CircularProgress
    expect(screen.getByText('Processing...')).toBeInTheDocument()
  })

  it('does not render action buttons when hideActions is true', () => {
    render(<Dialog {...defaultProps} hideActions={true} />)
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  })

  it('uses custom cancelText', () => {
    render(<Dialog {...defaultProps} cancelText="Go Back" />)
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument()
  })

  it('does not render confirm button if confirmText or onConfirm is missing', () => {
    const { rerender } = render(<Dialog {...defaultProps} confirmText={undefined} />)
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()

    rerender(<Dialog {...defaultProps} onConfirm={undefined} />)
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
  })

  it('uses the error color for destructive confirmations', () => {
    render(<Dialog {...defaultProps} destructive />)
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('MuiButton-colorError')
  })

  it('uses the primary color for regular confirmations', () => {
    render(<Dialog {...defaultProps} />)
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('MuiButton-colorPrimary')
  })
})
