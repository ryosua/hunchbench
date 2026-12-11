import {
  CombinedGraphQLErrors,
  CombinedProtocolErrors,
  ServerError,
  ServerParseError,
} from '@apollo/client/errors'
import type { GraphQLFormattedError } from 'graphql'
import { sourceErrorMessage, type SourceErrorLike } from './sourceErrorMessage'

export type ErrorAction = 'save' | 'load' | 'delete'

export type UserMessageAction = { label: string; href: string }

export type UserMessage = {
  title?: string
  message: string
  retryable: boolean
  reference?: string
  action?: UserMessageAction
}

export type UserMessageContext = { action?: ErrorAction }

const DOING: Record<ErrorAction, string> = {
  save: 'saving your changes',
  load: 'loading this',
  delete: 'deleting this',
}

export const GENERIC_MESSAGE = 'Something went wrong. Please try again.'

export const bugMessage = (action: ErrorAction = 'save') =>
  `Something went wrong ${DOING[action]}. Please try again. If it keeps happening, let us know.`

export const NETWORK_MESSAGE = "Can't reach Hunchbench. Check your connection and try again."

export const TIMEOUT_MESSAGE = 'Hunchbench took too long to answer. Please try again.'

export const SESSION_MESSAGE = 'Your session has expired. Restart Hunchbench and try again.'

export const FORBIDDEN_MESSAGE = "You don't have access to this."

export const NOT_FOUND_MESSAGE = "We couldn't find that item. It may have been deleted."

const BUG_CODES = new Set([
  'GRAPHQL_VALIDATION_FAILED',
  'GRAPHQL_PARSE_FAILED',
  'BAD_REQUEST',
  'BAD_USER_INPUT',
  'OPERATION_RESOLUTION_FAILURE',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
])

const PROVIDER_KINDS: Record<string, SourceErrorLike['kind']> = {
  PROVIDER_AUTH_EXPIRED: 'credentials',
  PROVIDER_QUOTA: 'quota',
  PROVIDER_QUERY_INVALID: 'invalidQuery',
}

const generic = (reference?: string): UserMessage => ({
  message: GENERIC_MESSAGE,
  retryable: true,
  ...(reference ? { reference } : {}),
})

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

const fromGraphQLError = (
  error: GraphQLFormattedError,
  action: ErrorAction | undefined
): UserMessage => {
  const extensions = error.extensions ?? {}
  const code = text(extensions.code)
  if (code === 'BAD_USER_INPUT' && extensions.userFacing === true) {
    return { message: error.message, retryable: false }
  }
  if (code && BUG_CODES.has(code)) return { message: bugMessage(action), retryable: true }
  if (code === 'UNAUTHENTICATED') return { message: SESSION_MESSAGE, retryable: false }
  if (code === 'FORBIDDEN') return { message: FORBIDDEN_MESSAGE, retryable: false }
  if (code === 'NOT_FOUND') return { message: NOT_FOUND_MESSAGE, retryable: false }
  if (code && PROVIDER_KINDS[code]) {
    return sourceErrorMessage({
      kind: PROVIDER_KINDS[code],
      provider: text(extensions.provider),
      subject: text(extensions.subject),
      subjectType: text(extensions.subjectType),
    })
  }
  return generic(text(extensions.reference))
}

const fromServerError = (error: ServerError): UserMessage => {
  if (error.statusCode === 401) return { message: SESSION_MESSAGE, retryable: false }
  if (error.statusCode === 403) return { message: FORBIDDEN_MESSAGE, retryable: false }
  return generic()
}

const nameOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''

const isTimeout = (error: unknown) => ['AbortError', 'TimeoutError'].includes(nameOf(error))

const isNetworkFailure = (error: unknown) =>
  error instanceof TypeError && /fetch|network|load failed/i.test(error.message)

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

export const toUserMessage = (error: unknown, context: UserMessageContext = {}): UserMessage => {
  if (CombinedGraphQLErrors.is(error)) {
    const [first] = error.errors
    return first ? fromGraphQLError(first, context.action) : generic()
  }
  if (CombinedProtocolErrors.is(error))
    return { message: bugMessage(context.action), retryable: true }
  if (ServerError.is(error)) return fromServerError(error)
  if (ServerParseError.is(error)) return generic()
  if (isTimeout(error)) return { message: TIMEOUT_MESSAGE, retryable: true }
  if (isNetworkFailure(error) || isOffline()) return { message: NETWORK_MESSAGE, retryable: true }
  return generic()
}
