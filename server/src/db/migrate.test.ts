import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  DatabaseDamagedError,
  DatabaseVersionError,
  checksumOf,
  migrateDatabase,
  migrationsDir,
  openDatabase,
  planMigrations,
  readMigrations,
  type MigrationFile,
} from './migrate'

const migration = (name: string, sql: string): MigrationFile => ({
  name,
  sql,
  checksum: checksumOf(sql),
})

const parents = migration(
  '1_parents',
  `CREATE TABLE "Parent" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL);
CREATE TABLE "Child" ("id" TEXT NOT NULL PRIMARY KEY, "parentId" TEXT NOT NULL,
  CONSTRAINT "Child_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent" ("id") ON DELETE CASCADE);`
)

const redefineParent = migration(
  '2_redefine_parent',
  `PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Parent" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL, "note" TEXT);
INSERT INTO "new_Parent" ("id", "name") SELECT "id", "name" FROM "Parent";
DROP TABLE "Parent";
ALTER TABLE "new_Parent" RENAME TO "Parent";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;`
)

let dir: string
let file: string
let backupDir: string

const query = async (sql: string) => {
  const client = openDatabase(file)
  try {
    return (await client.execute(sql)).rows
  } finally {
    client.close()
  }
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-migrate-'))
  file = path.join(dir, 'test.db')
  backupDir = path.join(dir, 'backups')
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('planMigrations', () => {
  const local = [parents, redefineParent]

  it('lists every local migration as pending on a fresh database', () => {
    expect(planMigrations([], local)).toEqual({
      pending: local,
      unknown: [],
      failed: [],
      fresh: true,
    })
  })

  it('finds migrations the code does not know', () => {
    const plan = planMigrations(
      [{ name: '9_from_a_newer_version', finished: true, rolledBack: false }],
      local
    )
    expect(plan.unknown).toEqual(['9_from_a_newer_version'])
    expect(plan.fresh).toBe(false)
  })

  it('finds migrations that started but did not finish', () => {
    const plan = planMigrations([{ name: '1_parents', finished: false, rolledBack: false }], local)
    expect(plan.failed).toEqual(['1_parents'])
    expect(plan.pending).toEqual(local)
  })
})

describe('migrateDatabase', () => {
  it('applies every migration to a new database and records them like the Prisma CLI', async () => {
    const result = await migrateDatabase({ file, migrations: [parents], backupDir })

    expect(result).toEqual({ applied: ['1_parents'], fresh: true, backup: null })
    expect(
      await query('SELECT migration_name, checksum, applied_steps_count FROM _prisma_migrations')
    ).toEqual([
      expect.objectContaining({
        migration_name: '1_parents',
        checksum: parents.checksum,
        applied_steps_count: 1,
      }),
    ])
    expect(await query('PRAGMA journal_mode')).toEqual([
      expect.objectContaining({ journal_mode: 'wal' }),
    ])
  })

  it('does nothing when the database is up to date', async () => {
    await migrateDatabase({ file, migrations: [parents], backupDir })

    expect(await migrateDatabase({ file, migrations: [parents], backupDir })).toEqual({
      applied: [],
      fresh: false,
      backup: null,
    })
  })

  it('backs up an existing database before updating it and keeps rows that tables point at', async () => {
    await migrateDatabase({ file, migrations: [parents], backupDir })
    await query(`INSERT INTO "Parent" VALUES ('p1', 'Parent')`)
    await query(`INSERT INTO "Child" VALUES ('c1', 'p1')`)

    const result = await migrateDatabase({ file, migrations: [parents, redefineParent], backupDir })

    expect(result.applied).toEqual(['2_redefine_parent'])
    expect(result.backup).toMatch(/before-update\.db$/)
    expect(readdirSync(backupDir)).toHaveLength(1)
    expect(await query('SELECT id FROM "Child"')).toEqual([expect.objectContaining({ id: 'c1' })])
    expect(await query('PRAGMA foreign_keys')).toEqual([
      expect.objectContaining({ foreign_keys: 1 }),
    ])
  })

  it('refuses a database migrated by a newer version', async () => {
    await migrateDatabase({ file, migrations: [parents, redefineParent], backupDir })

    await expect(migrateDatabase({ file, migrations: [parents], backupDir })).rejects.toThrow(
      DatabaseVersionError
    )
  })

  it('refuses a damaged database before changing it', async () => {
    await migrateDatabase({ file, migrations: [parents], backupDir })
    await query(`INSERT INTO "Parent" ("id", "name") VALUES ('1', 'a'), ('2', 'b')`)
    await query('CREATE INDEX "Parent_name_idx" ON "Parent" ("name")')
    const client = openDatabase(file)
    await client.execute('PRAGMA writable_schema=ON')
    await client.execute(
      `UPDATE sqlite_master SET sql = 'CREATE INDEX "Parent_name_idx" ON "Parent" ("id")' WHERE name = 'Parent_name_idx'`
    )
    client.close()

    await expect(
      migrateDatabase({ file, migrations: [parents, redefineParent], backupDir })
    ).rejects.toThrow(DatabaseDamagedError)
    expect((await query('SELECT count(*) AS applied FROM "_prisma_migrations"'))[0].applied).toBe(1)
  })

  it('rolls back a migration that fails and does not record it', async () => {
    const broken = migration(
      '2_broken',
      'CREATE TABLE "Other" ("id" TEXT); SELECT * FROM "Missing";'
    )
    await migrateDatabase({ file, migrations: [parents], backupDir })

    await expect(
      migrateDatabase({ file, migrations: [parents, broken], backupDir })
    ).rejects.toThrow('Could not apply the database update 2_broken')
    expect(await query(`SELECT name FROM sqlite_master WHERE name = 'Other'`)).toEqual([])
    expect(await query('SELECT migration_name FROM _prisma_migrations')).toHaveLength(1)
  })
})

describe('readMigrations', () => {
  it('reads the checked-in migrations in order with their checksums', () => {
    const migrations = readMigrations(migrationsDir())

    expect(migrations.length).toBeGreaterThan(0)
    expect(migrations.map((item) => item.name)).toEqual(
      [...migrations.map((item) => item.name)].sort()
    )
    expect(migrations[0].checksum).toBe(checksumOf(migrations[0].sql))
  })
})
