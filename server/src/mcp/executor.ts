import { graphql, type GraphQLSchema } from 'graphql'

export type GraphQLExecutor = (
  query: string,
  variables?: Record<string, unknown>
) => Promise<unknown>

export class GraphQLExecutionError extends Error {
  readonly errors: unknown[]

  constructor(message: string, errors: unknown[]) {
    super(message)
    this.name = 'GraphQLExecutionError'
    this.errors = errors
  }
}

type GraphQLResponse = {
  data?: unknown
  errors?: { message: string }[]
}

export const createHttpExecutor =
  (url: string, headers: Record<string, string> = {}): GraphQLExecutor =>
  async (query, variables) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ query, variables: variables ?? {} }),
    })

    if (!response.ok) {
      throw new GraphQLExecutionError(`GraphQL request failed with status ${response.status}`, [])
    }

    const body = (await response.json()) as GraphQLResponse

    if (body.errors?.length) {
      throw new GraphQLExecutionError(
        body.errors.map((error) => error.message).join('; '),
        body.errors
      )
    }

    return body.data
  }

export const createLocalExecutor =
  (schema: GraphQLSchema): GraphQLExecutor =>
  async (query, variables) => {
    const result = await graphql({ schema, source: query, variableValues: variables ?? {} })

    if (result.errors?.length) {
      throw new GraphQLExecutionError(result.errors.map((error) => error.message).join('; '), [
        ...result.errors,
      ])
    }

    return result.data
  }
