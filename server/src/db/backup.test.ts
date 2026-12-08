import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupDatabase, backupFileName, restoreDatabase } from './backup'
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
    restoreDatabase(backup, file)

    expect(await run(file, 'SELECT name FROM "Idea"')).toEqual([
      expect.objectContaining({ name: 'Coffee' }),
    ])
  })

  it('refuses a file that is not a SQLite database', () => {
    const notADatabase = path.join(dir, 'notes.txt')
    writeFileSync(notADatabase, 'hello')

    expect(() => restoreDatabase(notADatabase, file)).toThrow('is not a Hunchbench database backup')
  })
})
