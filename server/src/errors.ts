import { randomUUID } from 'node:crypto'
import { GraphQLError, type GraphQLFormattedError } from 'graphql'

export const userError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT', userFacing: true } })

export const invalidInputError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

export const notFoundError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'NOT_FOUND' } })

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

const MASKED_CODES = new Set(['INTERNAL_SERVER_ERROR'])

export const isUnexpected = (formatted: GraphQLFormattedError) => {
  const code = formatted.extensions?.code
  return typeof code !== 'string' || MASKED_CODES.has(code)
}

export const newReference = () => randomUUID().slice(0, 8)

type Logger = (message: string, error: unknown) => void

export const createErrorFormatter =
  (log: Logger = console.error, reference: () => string = newReference) =>
  (formatted: GraphQLFormattedError, error: unknown): GraphQLFormattedError => {
    if (!isUnexpected(formatted)) return formatted
    const id = reference()
    log(`GraphQL error ${id} at ${formatted.path?.join('.') ?? 'request'}:`, error)
    return {
      message: 'Internal server error',
      path: formatted.path,
      extensions: { code: 'INTERNAL_SERVER_ERROR', reference: id },
    }
  }
