import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import NavBar from './NavBar'

describe('NavBar', () => {
  it('shows the Hunchbench wordmark linking home', () => {
    render(
      <MemoryRouter>
        <NavBar />
      </MemoryRouter>
    )

    const homeLink = screen.getByRole('link', { name: 'Hunchbench home' })
    expect(homeLink).toHaveAttribute('href', '/')
    expect(homeLink).toHaveTextContent('Hunchbench')
  })

  it('renders its children', () => {
    render(
      <MemoryRouter>
        <NavBar>
          <button type="button">Menu</button>
        </NavBar>
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument()
  })
})
