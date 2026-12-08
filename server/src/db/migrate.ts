import { createClient, type Client } from '@libsql/client'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUSY_TIMEOUT_MS, databaseUrl } from '../config.js'
import { backupDatabase } from './backup.js'

export type MigrationFile = { name: string; sql: string; checksum: string }

export type AppliedMigration = {
  name: string
  finished: boolean
  rolledBack: boolean
}

export type MigrationPlan = {
  pending: MigrationFile[]
  unknown: string[]
  failed: string[]
  fresh: boolean
}

export type MigrationResult = {
  applied: string[]
  fresh: boolean
  backup: string | null
}

export class DatabaseVersionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DatabaseVersionError'
  }
}

export class DatabaseDamagedError extends Error {
  constructor(details: string) {
    super(
      `Your Hunchbench database is damaged (${details}). Restore it from a backup in the backups folder next to it.`
    )
    this.name = 'DatabaseDamagedError'
  }
}

const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error))

const checkIntegrity = async (client: Client) => {
  const problems = await client.execute('PRAGMA integrity_check(3)').catch((error: unknown) => {
    throw new DatabaseDamagedError(describeError(error))
  })
  const messages = problems.rows.map((row) => String(row[0]))
  if (messages.join() !== 'ok') {
    throw new DatabaseDamagedError(messages.join('; '))
  }
}

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    TEXT PRIMARY KEY NOT NULL,
    "checksum"              TEXT NOT NULL,
    "finished_at"           DATETIME,
    "migration_name"        TEXT NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        DATETIME,
    "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
)`

const moduleDir = path.dirname(fileURLToPath(import.meta.url))

export const migrationsDir = () => {
  const candidates = [
    path.join(moduleDir, 'prisma', 'migrations'),
    path.join(moduleDir, '..', '..', 'prisma', 'migrations'),
  ]
  const found = candidates.find((candidate) => existsSync(candidate))
  if (!found) {
    throw new Error(`Could not find the database migrations in ${candidates.join(' or ')}`)
  }
  return found
}

export const checksumOf = (sql: string) => createHash('sha256').update(sql).digest('hex')

export const readMigrations = (dir: string): MigrationFile[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(path.join(dir, entry.name, 'migration.sql'))
    )
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const sql = readFileSync(path.join(dir, name, 'migration.sql'), 'utf-8')
      return { name, sql, checksum: checksumOf(sql) }
    })

export const planMigrations = (
  applied: AppliedMigration[],
  local: MigrationFile[]
): MigrationPlan => {
  const done = applied.filter((migration) => migration.finished && !migration.rolledBack)
  const doneNames = new Set(done.map((migration) => migration.name))
  const localNames = new Set(local.map((migration) => migration.name))
  return {
    pending: local.filter((migration) => !doneNames.has(migration.name)),
    unknown: done.map((migration) => migration.name).filter((name) => !localNames.has(name)),
    failed: applied
      .filter((migration) => !migration.finished && !migration.rolledBack)
      .map((migration) => migration.name),
    fresh: done.length === 0,
  }
}

export const describePlanProblem = (plan: MigrationPlan) => {
  if (plan.unknown.length) {
    return `This database was updated by a newer version of Hunchbench (it has ${plan.unknown.join(', ')}). Update Hunchbench, or restore a backup made before the update.`
  }
  if (plan.failed.length) {
    return `A database update did not finish (${plan.failed.join(', ')}). Restore a backup made before the update.`
  }
  return null
}

export const openDatabase = (file: string) =>
  createClient({ url: databaseUrl(file), concurrency: 1, timeout: BUSY_TIMEOUT_MS })

const readApplied = async (client: Client): Promise<AppliedMigration[]> => {
  await client.execute(MIGRATIONS_TABLE)
  const result = await client.execute(
    'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"'
  )
  return result.rows.map((row) => ({
    name: String(row.migration_name),
    finished: row.finished_at !== null,
    rolledBack: row.rolled_back_at !== null,
  }))
}

const applyMigration = async (client: Client, migration: MigrationFile) => {
  const startedAt = Date.now()
  await client.execute('PRAGMA foreign_keys=OFF')
  const transaction = await client.transaction('write')
  try {
    await transaction.executeMultiple(migration.sql)
    const violations = await transaction.execute('PRAGMA foreign_key_check')
    if (violations.rows.length) {
      throw new Error(`it leaves ${violations.rows.length} rows pointing at missing records`)
    }
    await transaction.execute({
      sql: 'INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) VALUES (?, ?, ?, ?, NULL, NULL, ?, 1)',
      args: [randomUUID(), migration.checksum, Date.now(), migration.name, startedAt],
    })
    await transaction.commit()
  } catch (error) {
    await transaction.rollback()
    throw new Error(
      `Could not apply the database update ${migration.name}: ${error instanceof Error ? error.message : String(error)}`
    )
  } finally {
    transaction.close()
    await client.execute('PRAGMA foreign_keys=ON')
  }
}

export const checkDatabase = async (file: string, migrations: MigrationFile[]) => {
  const client = openDatabase(file)
  try {
    return planMigrations(await readApplied(client), migrations)
  } finally {
    client.close()
  }
}

export const migrateDatabase = async ({
  file,
  migrations,
  backupDir,
}: {
  file: string
  migrations: MigrationFile[]
  backupDir: string
}): Promise<MigrationResult> => {
  mkdirSync(path.dirname(file), { recursive: true })
  const client = openDatabase(file)
  try {
    await client.execute('PRAGMA journal_mode=WAL')
    await checkIntegrity(client)
    const plan = planMigrations(await readApplied(client), migrations)
    const problem = describePlanProblem(plan)
    if (problem) {
      throw new DatabaseVersionError(problem)
    }
    if (!plan.pending.length) {
      return { applied: [], fresh: false, backup: null }
    }
    const backup = plan.fresh ? null : await backupDatabase(client, backupDir, 'before-update')
    for (const migration of plan.pending) {
      await applyMigration(client, migration)
    }
    return { applied: plan.pending.map((migration) => migration.name), fresh: plan.fresh, backup }
  } finally {
    client.close()
  }
}
