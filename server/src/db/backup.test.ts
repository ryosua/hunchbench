import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupDatabase, backupFileName, replaceDatabaseFile, restoreDatabase } from './backup'
import { openDatabase } from './migrate'

let dir: string
let file: string

const run = async (target: string, sql: string) => {
  const client = openDatabase(target)
  try {
    return (await client.execute(sql)).rows
  } finally {
    client.close()
  }
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-backup-'))
  file = path.join(dir, 'hunchbench.db')
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('backupFileName', () => {
  it('names backups by UTC time and label', () => {
    expect(backupFileName(new Date('2026-12-08T09:05:03.120Z'), 'before-update')).toBe(
      'hunchbench-20261208-090503-before-update.db'
    )
  })
})

describe('backup and restore', () => {
  it('copies the database and puts the copy back later', async () => {
    await run(file, 'CREATE TABLE "Idea" ("name" TEXT)')
    await run(file, `INSERT INTO "Idea" VALUES ('Coffee')`)

    const client = openDatabase(file)
    const backup = await backupDatabase(client, path.join(dir, 'backups'))
    client.close()

    await run(file, `DELETE FROM "Idea"`)
    const restoring = openDatabase(file)
    await restoreDatabase(restoring, backup)
    restoring.close()

    expect(await run(file, 'SELECT name FROM "Idea"')).toEqual([
      expect.objectContaining({ name: 'Coffee' }),
    ])
  })

  it('restores in place while another connection keeps the database open', async () => {
    await run(file, 'PRAGMA journal_mode=WAL')
    await run(file, 'CREATE TABLE "Idea" ("id" TEXT PRIMARY KEY, "name" TEXT)')
    await run(
      file,
      'CREATE TABLE "Note" ("ideaId" TEXT REFERENCES "Idea" ("id") ON DELETE CASCADE)'
    )
    await run(file, `INSERT INTO "Idea" VALUES ('1', 'Coffee')`)
    await run(file, `INSERT INTO "Note" VALUES ('1')`)
    const client = openDatabase(file)
    const backup = await backupDatabase(client, path.join(dir, 'backups'))
    client.close()

    await run(file, 'CREATE TABLE "Later" ("id" TEXT)')
    await run(file, `UPDATE "Idea" SET name = 'Tea'`)
    const other = openDatabase(file)
    expect((await other.execute('SELECT name FROM "Idea"')).rows[0].name).toBe('Tea')

    const restoring = openDatabase(file)
    await restoreDatabase(restoring, backup)
    restoring.close()

    expect((await other.execute('SELECT name FROM "Idea"')).rows[0].name).toBe('Coffee')
    expect((await other.execute('SELECT count(*) AS notes FROM "Note"')).rows[0].notes).toBe(1)
    other.close()
    expect(await run(file, "SELECT name FROM sqlite_master WHERE name = 'Later'")).toEqual([])
    expect((await run(file, 'PRAGMA journal_mode'))[0].journal_mode).toBe('wal')
  })

  it('refuses a file that is not a SQLite database', async () => {
    const notADatabase = path.join(dir, 'notes.txt')
    writeFileSync(notADatabase, 'hello')
    const client = openDatabase(file)

    await expect(restoreDatabase(client, notADatabase)).rejects.toThrow(
      'is not a Hunchbench database backup'
    )
    client.close()
    expect(() => replaceDatabaseFile(notADatabase, file)).toThrow(
      'is not a Hunchbench database backup'
    )
  })
})
