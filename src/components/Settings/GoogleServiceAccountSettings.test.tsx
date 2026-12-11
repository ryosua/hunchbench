import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { GraphQLError } from 'graphql'
import { describe, expect, it } from 'vitest'
import {
  CLEAR_GOOGLE_SERVICE_ACCOUNT,
  GET_GOOGLE_SERVICE_ACCOUNT,
  SAVE_GOOGLE_SERVICE_ACCOUNT,
  type GoogleServiceAccount,
} from '../../graphql/settings'
import GoogleServiceAccountSettings from './GoogleServiceAccountSettings'

const keyJson = JSON.stringify({
  type: 'service_account',
  client_email: 'hunchbench@project.iam.gserviceaccount.com',
  private_key: 'key',
})

const account = (
  source: GoogleServiceAccount['source'],
  clientEmail: string | null = 'hunchbench@project.iam.gserviceaccount.com'
): GoogleServiceAccount => ({ __typename: 'GoogleServiceAccount', source, clientEmail })

const statusMock = (value: GoogleServiceAccount): MockedResponse => ({
  request: { query: GET_GOOGLE_SERVICE_ACCOUNT },
  result: { data: { googleServiceAccount: value } },
})

const saveMock = (key: string, result: MockedResponse['result']): MockedResponse => ({
  request: { query: SAVE_GOOGLE_SERVICE_ACCOUNT, variables: { keyJson: key } },
  result,
})

const renderSettings = (mocks: MockedResponse[]) =>
  render(
    <MockedProvider mocks={mocks}>
      <GoogleServiceAccountSettings />
    </MockedProvider>
  )

describe('GoogleServiceAccountSettings', () => {
  it('says when there are no Google credentials yet', async () => {
    renderSettings([statusMock(account('NONE', null))])

    expect(await screen.findByText(/No Google credentials yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save key' })).toBeDisabled()
  })

  it('explains that a saved key replaces credentials from the environment', async () => {
    renderSettings([statusMock(account('ENVIRONMENT'))])

    expect(await screen.findByText(/GOOGLE_SERVICE_ACCOUNT_JSON/)).toHaveTextContent(
      'A key saved here takes its place'
    )
  })

  it('saves a pasted key and shows which account is used', async () => {
    const user = userEvent.setup()
    renderSettings([
      statusMock(account('NONE', null)),
      saveMock(keyJson, { data: { saveGoogleServiceAccount: account('SAVED') } }),
    ])

    await user.click(await screen.findByLabelText('Service account key (JSON)'))
    await user.paste(keyJson)
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(
      await screen.findByText(
        'Saved. Google data sources now use hunchbench@project.iam.gserviceaccount.com.'
      )
    ).toBeInTheDocument()
    expect(screen.getByText(/Using the saved key for/)).toBeInTheDocument()
    expect(screen.getByLabelText('Service account key (JSON)')).toHaveValue('')
  })

  it('reads the key from a chosen file', async () => {
    const user = userEvent.setup()
    renderSettings([statusMock(account('NONE', null))])

    await user.upload(
      await screen.findByLabelText('Key file'),
      new File([keyJson], 'key.json', { type: 'application/json' })
    )

    expect(screen.getByLabelText('Service account key (JSON)')).toHaveValue(keyJson)
  })

  it('shows why a key was rejected', async () => {
    const user = userEvent.setup()
    renderSettings([
      statusMock(account('NONE', null)),
      saveMock('{}', {
        errors: [
          new GraphQLError('This is not a service account key.', {
            extensions: { code: 'BAD_USER_INPUT', userFacing: true },
          }),
        ],
      }),
    ])

    await user.click(await screen.findByLabelText('Service account key (JSON)'))
    await user.paste('{}')
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(await screen.findByText('This is not a service account key.')).toBeInTheDocument()
  })

  it('removes a saved key', async () => {
    const user = userEvent.setup()
    renderSettings([
      statusMock(account('SAVED')),
      {
        request: { query: CLEAR_GOOGLE_SERVICE_ACCOUNT },
        result: { data: { clearGoogleServiceAccount: account('NONE', null) } },
      },
    ])

    await user.click(await screen.findByRole('button', { name: 'Remove' }))

    expect(await screen.findByText(/No Google credentials yet/)).toBeInTheDocument()
  })
})
