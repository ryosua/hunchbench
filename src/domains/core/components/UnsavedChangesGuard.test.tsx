import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, RouterProvider, createMemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import UnsavedChangesGuard from './UnsavedChangesGuard'

const renderGuard = (when: boolean) => {
  const router = createMemoryRouter(
    [
      {
        path: '/form',
        element: (
          <>
            <Link to="/form?tab=2">Same page</Link>
            <Link to="/elsewhere">Elsewhere</Link>
            <UnsavedChangesGuard when={when} />
          </>
        ),
      },
      { path: '/elsewhere', element: <div>Elsewhere page</div> },
    ],
    { initialEntries: ['/form'] }
  )
  render(<RouterProvider router={router} />)
  return router
}

const fireBeforeUnload = () => {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('UnsavedChangesGuard', () => {
  it('lets navigation through when there is nothing unsaved', async () => {
    const user = userEvent.setup()
    renderGuard(false)

    await user.click(screen.getByRole('link', { name: 'Elsewhere' }))

    expect(await screen.findByText('Elsewhere page')).toBeInTheDocument()
    expect(fireBeforeUnload()).toBe(false)
  })

  it('does not block a change that stays on the same page', async () => {
    const user = userEvent.setup()
    const router = renderGuard(true)

    await user.click(screen.getByRole('link', { name: 'Same page' }))

    expect(router.state.location.search).toBe('?tab=2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks the browser to confirm closing or reloading with unsaved changes', () => {
    renderGuard(true)

    expect(fireBeforeUnload()).toBe(true)
  })

  it('blocks leaving the page until the user confirms', async () => {
    const user = userEvent.setup()
    renderGuard(true)

    await user.click(screen.getByRole('link', { name: 'Elsewhere' }))
    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Leave Without Saving' }))
    expect(await screen.findByText('Elsewhere page')).toBeInTheDocument()
  })
})
