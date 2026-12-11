import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import { GraphQLError } from 'graphql'
import type { MockedResponse } from '@apollo/client/testing'
import DataSourcesDialog from './DataSourcesDialog'
import {
  CREATE_ANALYTICS_CONNECTION,
  DELETE_ANALYTICS_CONNECTION,
  GET_ANALYTICS_CONNECTIONS,
  TEST_ANALYTICS_CONNECTION_SETTINGS,
} from '../../graphql/analytics'
import { gaConnection, providers, senderConnection } from '../Analytics/testFixtures'

const connectionsRefetch: MockedResponse = {
  request: { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId: 'idea-1' } },
  result: { data: { analyticsConnections: [gaConnection] } },
}

const gaInput = {
  provider: 'googleAnalytics',
  name: 'example.com',
  config: [{ key: 'propertyId', value: '123456789' }],
  secret: null,
}

const renderDialog = (mocks: MockedResponse[], connections = [gaConnection, senderConnection]) =>
  render(
    <MockedProvider mocks={mocks}>
      <DataSourcesDialog
        open
        onClose={vi.fn()}
        ideaId="idea-1"
        ideaName="Meal Kit Club"
        connections={connections}
        providers={providers}
      />
    </MockedProvider>
  )

describe('DataSourcesDialog', () => {
  const user = userEvent.setup()

  it('lists data sources with their status', () => {
    renderDialog([])

    const ga = screen.getByRole('region', { name: 'Google Analytics 4 example.com' })
    expect(within(ga).getByText(/Connected · checked/)).toBeInTheDocument()
    const sender = screen.getByRole('region', { name: 'Sender.net Email list' })
    expect(
      within(sender).getByText(/Your Sender.net connection needs to be reconnected/)
    ).toBeInTheDocument()
    expect(within(sender).queryByText(/rejected the API token/)).not.toBeInTheDocument()
  })

  it('tests and saves a new GA4 data source', async () => {
    const createResult = vi.fn(() => ({ data: { createAnalyticsConnection: gaConnection } }))
    renderDialog([
      {
        request: {
          query: TEST_ANALYTICS_CONNECTION_SETTINGS,
          variables: { ideaId: 'idea-1', id: null, input: gaInput },
        },
        result: {
          data: {
            testAnalyticsConnectionSettings: {
              ok: true,
              message: 'Connected. 3,058 active users in the last 28 days.',
              errorKind: null,
            },
          },
        },
      },
      {
        request: {
          query: CREATE_ANALYTICS_CONNECTION,
          variables: { ideaId: 'idea-1', input: gaInput },
        },
        result: createResult,
      },
      connectionsRefetch,
    ])

    await user.click(screen.getByRole('button', { name: 'Add data source' }))
    await user.click(await screen.findByRole('menuitem', { name: /Google Analytics 4/ }))
    expect(screen.getByText(/hunchbench@example.iam.gserviceaccount.com/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Name/), 'example.com')
    await user.type(screen.getByLabelText(/^Property ID/), '123456789')
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    expect(
      await screen.findByText('Connected. 3,058 active users in the last 28 days.')
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(createResult).toHaveBeenCalled())
  })

  it('keeps a saved token unless a new one is entered', async () => {
    renderDialog([])

    await user.click(screen.getByRole('button', { name: 'Edit Email list' }))

    const token = screen.getByLabelText(/API token/)
    expect(token).toHaveAttribute('placeholder', 'Token saved. Paste a new one to replace it.')
    expect(token).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('requires a token for a new Sender.net data source', async () => {
    renderDialog([])

    await user.click(screen.getByRole('button', { name: 'Add data source' }))
    await user.click(await screen.findByRole('menuitem', { name: /Sender.net/ }))
    await user.type(screen.getByLabelText(/^Name/), 'Email list')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(screen.getByLabelText(/API token/), 'secret-token')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('explains why a data source cannot be deleted', async () => {
    renderDialog([
      {
        request: { query: DELETE_ANALYTICS_CONNECTION, variables: { id: 'conn-ga' } },
        result: {
          errors: [
            new GraphQLError('1 piece of evidence still use this data source. Remove it first.', {
              extensions: { code: 'BAD_USER_INPUT', userFacing: true },
            }),
          ],
        },
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Delete example.com' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText(/Remove it first/)).toBeInTheDocument()
  })

  it('warns that deleting a data source turns its key metrics back into text', async () => {
    renderDialog([])

    await user.click(screen.getByRole('button', { name: 'Delete Email list' }))

    expect(screen.getByText(/1 key metric will go back to plain text/)).toBeInTheDocument()
  })
})
