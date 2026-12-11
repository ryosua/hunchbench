import { GraphQLError } from 'graphql'
import { describe, expect, it, vi } from 'vitest'
import { createErrorFormatter, notFoundError, userError } from './errors'

describe('createErrorFormatter', () => {
  it('masks unexpected errors and logs the original with a reference', () => {
    const log = vi.fn()
    const format = createErrorFormatter(log, () => 'abc123')
    const original = new Error('connect ECONNREFUSED /var/db.sqlite')

    const formatted = format(
      { message: original.message, path: ['ideas'], extensions: { code: 'INTERNAL_SERVER_ERROR' } },
      original
    )

    expect(formatted).toEqual({
      message: 'Internal server error',
      path: ['ideas'],
      extensions: { code: 'INTERNAL_SERVER_ERROR', reference: 'abc123' },
    })
    expect(log).toHaveBeenCalledWith(expect.stringContaining('abc123'), original)
  })

  it('masks errors without a code', () => {
    const format = createErrorFormatter(vi.fn(), () => 'ref')

    expect(format({ message: 'boom' }, new Error('boom')).message).toBe('Internal server error')
  })

  it('passes errors with a known code through', () => {
    const log = vi.fn()
    const format = createErrorFormatter(log)
    const error = userError('Title is required')
    const formatted = { message: error.message, extensions: error.extensions }

    expect(format(formatted, error)).toBe(formatted)
    expect(log).not.toHaveBeenCalled()
  })
})

describe('error helpers', () => {
  it('marks user errors as safe to show', () => {
    expect(userError('Name is required').extensions).toEqual({
      code: 'BAD_USER_INPUT',
      userFacing: true,
    })
  })

  it('gives missing records the NOT_FOUND code', () => {
    const error = notFoundError('No evidence with id 1')
    expect(error).toBeInstanceOf(GraphQLError)
    expect(error.extensions.code).toBe('NOT_FOUND')
  })
})
