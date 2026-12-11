import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors'
import type { GraphQLFormattedError } from 'graphql'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FORBIDDEN_MESSAGE,
  GENERIC_MESSAGE,
  NETWORK_MESSAGE,
  NOT_FOUND_MESSAGE,
  SESSION_MESSAGE,
  TIMEOUT_MESSAGE,
  bugMessage,
  toUserMessage,
} from './userMessage'

const graphQLError = (error: GraphQLFormattedError) =>
  new CombinedGraphQLErrors({ data: null, errors: [error] })

const serverError = (status: number) =>
  new ServerError('Response not successful', {
    response: new Response('{}', { status }),
    bodyText: '{}',
  })

const TYPENAME_ERROR =
  'Variable "$input" has invalid value at .query.filters[0]: Expected value of type "QueryFilterInput" not to include unknown field "__typename", found: { __typename: "QueryFilter", field: "eventName", operator: "equals", values: ["sign_up"] }.'

describe('toUserMessage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('turns the __typename variable error into the saving message', () => {
    expect(
      toUserMessage(
        graphQLError({ message: TYPENAME_ERROR, extensions: { code: 'BAD_USER_INPUT' } })
      )
    ).toEqual({
      message:
        'Something went wrong saving your changes. Please try again. If it keeps happening, let us know.',
      retryable: true,
    })
  })

  it('treats query validation failures as a bug on our side', () => {
    const error = graphQLError({
      message: 'Cannot query field "nope" on type "Query".',
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    })

    expect(toUserMessage(error, { action: 'load' }).message).toBe(bugMessage('load'))
  })

  it('shows messages the server wrote for people', () => {
    const error = graphQLError({
      message: 'Pick an end date on or after the start date.',
      extensions: { code: 'BAD_USER_INPUT', userFacing: true },
    })

    expect(toUserMessage(error)).toEqual({
      message: 'Pick an end date on or after the start date.',
      retryable: false,
    })
  })

  it.each([
    ['UNAUTHENTICATED', SESSION_MESSAGE],
    ['FORBIDDEN', FORBIDDEN_MESSAGE],
    ['NOT_FOUND', NOT_FOUND_MESSAGE],
  ])('maps %s to plain copy', (code, message) => {
    expect(
      toUserMessage(graphQLError({ message: 'No evidence with id 42', extensions: { code } }))
        .message
    ).toBe(message)
  })

  it('maps provider codes to provider copy', () => {
    expect(
      toUserMessage(
        graphQLError({
          message: '401 invalid_grant',
          extensions: { code: 'PROVIDER_AUTH_EXPIRED', provider: 'Google Analytics 4' },
        })
      )
    ).toMatchObject({
      message: expect.stringMatching(/^Your Google Analytics 4 connection needs to be reconnected/),
      action: { label: 'Reconnect', href: '/settings' },
    })
    expect(
      toUserMessage(
        graphQLError({
          message: '3 INVALID_ARGUMENT: Field xyz is not a valid metric.',
          extensions: {
            code: 'PROVIDER_QUERY_INVALID',
            provider: 'Google Analytics 4',
            subject: 'xyz',
            subjectType: 'metric',
          },
        })
      ).message
    ).toBe(
      "Google Analytics 4 didn't recognize the metric 'xyz'. Check the name or pick one from the list."
    )
    expect(
      toUserMessage(
        graphQLError({
          message: '8 RESOURCE_EXHAUSTED',
          extensions: { code: 'PROVIDER_QUOTA', provider: 'Google Analytics 4' },
        })
      ).message
    ).toBe('Google Analytics 4 is limiting requests right now. Try again in a few minutes.')
  })

  it('shows the generic message and reference for masked server errors', () => {
    expect(
      toUserMessage(
        graphQLError({
          message: 'Internal server error',
          extensions: { code: 'INTERNAL_SERVER_ERROR', reference: 'abc123' },
        })
      )
    ).toEqual({ message: GENERIC_MESSAGE, retryable: true, reference: 'abc123' })
  })

  it('maps HTTP errors by status', () => {
    expect(toUserMessage(serverError(401)).message).toBe(SESSION_MESSAGE)
    expect(toUserMessage(serverError(403)).message).toBe(FORBIDDEN_MESSAGE)
    expect(toUserMessage(serverError(502))).toEqual({ message: GENERIC_MESSAGE, retryable: true })
  })

  it('maps an unreadable response to the generic message', () => {
    const error = new ServerParseError(new SyntaxError('Unexpected token <'), {
      response: new Response('<html>', { status: 200 }),
      bodyText: '<html>',
    })

    expect(toUserMessage(error).message).toBe(GENERIC_MESSAGE)
  })

  it('maps fetch failures to the connection message', () => {
    expect(toUserMessage(new TypeError('Failed to fetch'))).toEqual({
      message: NETWORK_MESSAGE,
      retryable: true,
    })
  })

  it('maps any error while offline to the connection message', () => {
    vi.stubGlobal('navigator', { onLine: false })

    expect(toUserMessage(new Error('boom')).message).toBe(NETWORK_MESSAGE)
  })

  it('maps aborts and timeouts to the timeout message', () => {
    expect(
      toUserMessage(new DOMException('The user aborted a request.', 'AbortError')).message
    ).toBe(TIMEOUT_MESSAGE)
    expect(toUserMessage(new DOMException('Timed out', 'TimeoutError')).message).toBe(
      TIMEOUT_MESSAGE
    )
  })

  it('never passes a plain error message through', () => {
    expect(toUserMessage(new Error('SQLITE_BUSY: database is locked'))).toEqual({
      message: GENERIC_MESSAGE,
      retryable: true,
    })
  })

  it('handles values that are not errors', () => {
    expect(toUserMessage('oops').message).toBe(GENERIC_MESSAGE)
    expect(toUserMessage(undefined).message).toBe(GENERIC_MESSAGE)
    expect(toUserMessage({ weird: true }).message).toBe(GENERIC_MESSAGE)
  })
})
