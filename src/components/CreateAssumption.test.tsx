import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import CreateAssumption from './CreateAssumption'

type MockDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  confirmText?: string
  onConfirm?: () => void
  confirmDisabled?: boolean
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
    confirmDisabled,
    loading,
    children,
  }: MockDialogProps) => {
    if (!open) return null
    return (
      <div data-testid="mock-dialog">
        <h2>{title}</h2>
        <div>{children}</div>
        <button onClick={onConfirm} disabled={confirmDisabled} data-testid="confirm-button">
          {loading ? 'Loading...' : confirmText}
        </button>
        <button onClick={onClose} data-testid="cancel-button">
          Cancel
        </button>
      </div>
    )
  },
}))

describe('CreateAssumption', () => {
  const user = userEvent.setup()
  const mockOnSubmit = vi.fn()
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render dialog with form fields', () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    screen.getByTestId('mock-dialog')
    screen.getByRole('heading', { name: 'Add Assumption' })
    screen.getByLabelText(/Assumption Content/)
    screen.getByPlaceholderText('Enter your assumption...')
    screen.getByTestId('confirm-button')
    screen.getByTestId('cancel-button')
  })

  it('should disable confirm button when content is empty', () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
  })

  it('should populate initial content and enable confirm button', () => {
    render(
      <CreateAssumption
        onSubmit={mockOnSubmit}
        onClose={mockOnClose}
        loading={false}
        initialContent="Existing assumption"
        title="Edit Assumption"
        confirmText="Save Changes"
      />
    )

    screen.getByDisplayValue('Existing assumption')
    screen.getByRole('heading', { name: 'Edit Assumption' })
    expect(screen.getByTestId('confirm-button')).toHaveTextContent('Save Changes')
    expect(screen.getByTestId('confirm-button')).toBeEnabled()
  })

  it('should disable confirm button when content is only whitespace', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    await user.type(screen.getByLabelText(/Assumption Content/), '   ')
    expect(screen.getByTestId('confirm-button')).toBeDisabled()
  })

  it('should enable confirm button when content is provided', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    await user.type(screen.getByLabelText(/Assumption Content/), 'Valid assumption content')
    expect(screen.getByTestId('confirm-button')).toBeEnabled()
  })

  it('should call onSubmit with content and onClose when form is submitted', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    const content = 'This is a test assumption'
    await user.type(screen.getByLabelText(/Assumption Content/), content)
    await user.click(screen.getByTestId('confirm-button'))

    expect(mockOnSubmit).toHaveBeenCalledTimes(1)
    expect(mockOnSubmit).toHaveBeenCalledWith(content)
    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })

  it('should call onClose when cancel button is clicked', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    await user.click(screen.getByTestId('cancel-button'))

    expect(mockOnClose).toHaveBeenCalledTimes(1)
    expect(mockOnSubmit).not.toHaveBeenCalled()
  })

  it('should not submit when content is empty and confirm is clicked', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
    expect(mockOnSubmit).not.toHaveBeenCalled()
    expect(mockOnClose).not.toHaveBeenCalled()
  })

  it('should disable confirm button when loading is true', () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={true} />)

    expect(screen.getByTestId('confirm-button')).toBeDisabled()
    screen.getByText('Loading...')
  })

  it('should remain disabled even with content when loading is true', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={true} />)

    await user.type(screen.getByLabelText(/Assumption Content/), 'Valid assumption content')
    expect(screen.getByTestId('confirm-button')).toBeDisabled()
  })

  it('should update text field value as user types', async () => {
    render(<CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />)

    const textField = screen.getByLabelText(/Assumption Content/)
    const testText = 'Test assumption content'

    await user.type(textField, testText)
    expect(textField).toHaveValue(testText)
  })

  it('should update content when initialContent changes', async () => {
    const { rerender } = render(
      <CreateAssumption onSubmit={mockOnSubmit} onClose={mockOnClose} loading={false} />
    )

    expect(screen.getByLabelText(/Assumption Content/)).toHaveValue('')

    rerender(
      <CreateAssumption
        onSubmit={mockOnSubmit}
        onClose={mockOnClose}
        loading={false}
        initialContent="Updated text"
      />
    )

    expect(screen.getByLabelText(/Assumption Content/)).toHaveValue('Updated text')
  })
})
