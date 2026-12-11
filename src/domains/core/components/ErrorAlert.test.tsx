import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorAlert, { SourceErrorAlert } from './ErrorAlert'

const TECHNICAL = /Variable "\$|Expected value of type|__typename|GraphQL|\bat .*\.(js|ts)x?:\d+/

const graphQLError = (message: string, extensions: Record<string, unknown>) =>
  new CombinedGraphQLErrors({ data: null, errors: [{ message, extensions }] })

const stackError = () => {
  const error = new Error('Cannot read properties of undefined')
  error.stack =
    'TypeError: Cannot read properties of undefined\n    at save (EvidenceDialog.tsx:12:3)'
  return error
}

describe('ErrorAlert', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    [
      'a variable validation error',
      graphQLError(
        'Variable "$input" has invalid value at .query.filters[0]: Expected value of type "QueryFilterInput" not to include unknown field "__typename".',
        { code: 'BAD_USER_INPUT' }
      ),
    ],
    [
      'a GraphQL validation error',
      graphQLError('Cannot query field "nope" on type "Query". GraphQL request failed', {
        code: 'GRAPHQL_VALIDATION_FAILED',
      }),
    ],
    ['an error with a stack trace', stackError()],
    ['a server error', graphQLError('PrismaClientKnownRequestError: P2025', {})],
  ])('never shows the raw text of %s', (_, error) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<ErrorAlert error={error} label="Couldn't save" action="save" />)

    expect(screen.getByRole('alert').textContent).not.toMatch(TECHNICAL)
  })

  it('shows the label with a plain message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<ErrorAlert error={new Error('boom')} label="Couldn't delete the note" />)

    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't delete the note. Something went wrong. Please try again."
    )
  })

  it('logs the raw error for debugging', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new Error('SQLITE_BUSY')
    render(<ErrorAlert error={error} where="dashboard" />)

    expect(log).toHaveBeenCalledWith(expect.stringContaining('dashboard'), error)
  })

  it('shows the support reference of a masked server error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <ErrorAlert
        error={graphQLError('Internal server error', {
          code: 'INTERNAL_SERVER_ERROR',
          reference: 'abc123',
        })}
      />
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Reference: abc123')
  })

  it('renders nothing without an error', () => {
    const { container } = render(<ErrorAlert error={undefined} />)

    expect(container).toBeEmptyDOMElement()
  })
})

describe('SourceErrorAlert', () => {
  it('offers a reconnect link for an expired Google connection', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <MemoryRouter>
        <SourceErrorAlert
          error={{
            kind: 'credentials',
            message: 'invalid_grant: reauth related error (invalid_rapt)',
            provider: 'Google Analytics 4',
          }}
        />
      </MemoryRouter>
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your Google Analytics 4 connection needs to be reconnected.'
    )
    expect(screen.getByRole('link', { name: 'Reconnect' })).toHaveAttribute('href', '/settings')
    expect(screen.queryByText(/invalid_grant/)).not.toBeInTheDocument()
  })

  it('uses an info alert while a source is not set up', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<SourceErrorAlert error={{ kind: 'notConfigured', provider: 'Sender.net' }} />)

    expect(screen.getByRole('alert')).toHaveClass('MuiAlert-colorInfo')
  })
})
