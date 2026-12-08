import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import EditIdeaDialog from './EditIdeaDialog'

describe('EditIdeaDialog', () => {
  it('shows initial values and disables save without a name', async () => {
    const user = userEvent.setup()
    render(
      <EditIdeaDialog
        open
        onClose={vi.fn()}
        onSave={vi.fn()}
        initialName="Idea 1"
        initialDescription="Description"
      />
    )

    expect(screen.getByLabelText(/Idea Name/i)).toHaveValue('Idea 1')
    expect(screen.getByLabelText('Description')).toHaveValue('Description')

    const saveButton = screen.getByRole('button', { name: 'Save Changes' })
    expect(saveButton).toBeEnabled()

    await user.clear(screen.getByLabelText(/Idea Name/i))
    expect(saveButton).toBeDisabled()
  })

  it('saves the updated idea details', async () => {
    const user = userEvent.setup()
    const handleSave = vi.fn()
    render(
      <EditIdeaDialog
        open
        onClose={vi.fn()}
        onSave={handleSave}
        initialName="Idea 1"
        initialDescription=" Description "
      />
    )

    const nameField = await screen.findByLabelText(/Idea Name/i)
    await user.clear(nameField)
    await user.type(nameField, 'Updated Idea')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(handleSave).toHaveBeenCalledWith({
      name: 'Updated Idea',
      description: 'Description',
    })
  })
})
