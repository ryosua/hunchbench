import { render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { GET_GOOGLE_SERVICE_ACCOUNT } from '../../graphql/settings'
import SettingsPage from './SettingsPage'

describe('SettingsPage', () => {
  it('shows the Google service account settings with a way back to the ideas', async () => {
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: GET_GOOGLE_SERVICE_ACCOUNT },
            result: { data: { googleServiceAccount: { source: 'NONE', clientEmail: null } } },
          },
        ]}
      >
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </MockedProvider>
    )

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Google service account' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to ideas' })).toHaveAttribute('href', '/')
    expect(await screen.findByText(/No Google credentials yet/)).toBeInTheDocument()
  })
})
