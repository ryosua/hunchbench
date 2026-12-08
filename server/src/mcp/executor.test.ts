import { buildSchema } from 'graphql'
import { describe, expect, it } from 'vitest'
import { GraphQLExecutionError, createLocalExecutor } from './executor'

const schema = buildSchema('type Query { greet(name: String!): String! fail: String }')
const fields = schema.getQueryType()!.getFields()
fields.greet.resolve = (_: unknown, { name }: { name: string }) => `Hello ${name}`
fields.fail.resolve = () => {
  throw new Error('Idea not found')
}

describe('createLocalExecutor', () => {
  const execute = createLocalExecutor(schema)

  it('runs a query against the schema in process', async () => {
    await expect(
      execute('query Greet($name: String!) { greet(name: $name) }', { name: 'Claude' })
    ).resolves.toEqual({ greet: 'Hello Claude' })
  })

  it('throws the resolver errors like the HTTP executor does', async () => {
    await expect(execute('{ fail }')).rejects.toThrow(GraphQLExecutionError)
    await expect(execute('{ fail }')).rejects.toThrow('Idea not found')
  })

  it('throws validation errors for a query the schema does not have', async () => {
    await expect(execute('{ missing }')).rejects.toThrow('Cannot query field "missing"')
  })
})
