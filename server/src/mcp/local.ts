import { databasePath } from '../config.js'
import { prisma } from '../db.js'
import { checkDatabase, describePlanProblem, migrationsDir, readMigrations } from '../db/migrate.js'
import { prepareDatabase } from '../db/prepare.js'
import { buildSchema } from '../schema.js'
import { createLocalExecutor, type GraphQLExecutor } from './executor.js'

const failingExecutor =
  (message: string): GraphQLExecutor =>
  async () => {
    throw new Error(message)
  }

const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error))

export const createDatabaseExecutor = async (): Promise<{
  executor: GraphQLExecutor
  description: string
}> => {
  const file = databasePath()
  const description = `the database at ${file}`
  try {
    await prepareDatabase(file, prisma)
  } catch (error) {
    return { executor: failingExecutor(describeError(error)), description }
  }

  const migrations = readMigrations(migrationsDir())
  const execute = createLocalExecutor(buildSchema())
  const executor: GraphQLExecutor = async (query, variables) => {
    const problem = describePlanProblem(await checkDatabase(file, migrations))
    if (problem) {
      throw new Error(
        `${problem} Claude is still running the older Hunchbench MCP server: restart Claude.`
      )
    }
    return execute(query, variables)
  }
  return { executor, description }
}
