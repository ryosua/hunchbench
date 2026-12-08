import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import CreateIdeaDialog from './CreateIdeaDialog'

describe('CreateIdeaDialog', () => {
  it('disables create button when name is empty', () => {
    render(<CreateIdeaDialog open onClose={vi.fn()} onCreate={vi.fn()} />)

    expect(screen.getByText('Create Idea')).toBeDisabled()
  })

  it('submits trimmed form values', async () => {
    const user = userEvent.setup()
    const handleCreate = vi.fn()

    render(<CreateIdeaDialog open onClose={vi.fn()} onCreate={handleCreate} />)

    await user.type(screen.getByLabelText(/Idea Name/i), '  New Idea  ')
    await user.type(screen.getByLabelText(/Description/i), ' Summary ')

    await user.click(screen.getByText('Create Idea'))

    expect(handleCreate).toHaveBeenCalledWith({ name: 'New Idea', description: 'Summary' })
  })
})
