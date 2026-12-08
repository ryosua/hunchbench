import type { Client } from '@libsql/client'
import { closeSync, copyFileSync, mkdirSync, openSync, readSync, rmSync } from 'node:fs'
import path from 'node:path'

const SQLITE_HEADER = 'SQLite format 3\u0000'

const stamp = (date: Date) =>
  date
    .toISOString()
    .replace(/\.\d+Z$/, '')
    .replace(/[-:]/g, '')
    .replace('T', '-')

export const backupFileName = (date: Date = new Date(), label?: string) =>
  `hunchbench-${stamp(date)}${label ? `-${label}` : ''}.db`

export const backupDatabaseTo = async (client: Client, destination: string) => {
  mkdirSync(path.dirname(destination), { recursive: true })
  rmSync(destination, { force: true })
  try {
    await client.execute({ sql: 'VACUUM INTO ?', args: [destination] })
  } catch (error) {
    rmSync(destination, { force: true })
    throw error
  }
  return destination
}

export const backupDatabase = (client: Client, backupDir: string, label?: string) =>
  backupDatabaseTo(client, path.join(backupDir, backupFileName(new Date(), label)))

export const isSqliteFile = (file: string) => {
  const descriptor = openSync(file, 'r')
  try {
    const header = Buffer.alloc(SQLITE_HEADER.length)
    readSync(descriptor, header, 0, header.length, 0)
    return header.toString('latin1') === SQLITE_HEADER
  } finally {
    closeSync(descriptor)
  }
}

const assertBackupFile = (backupFile: string) => {
  if (!isSqliteFile(backupFile)) {
    throw new Error(`${backupFile} is not a Hunchbench database backup`)
  }
}

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`

const CREATE_ORDER: Record<string, number> = { table: 0, index: 1, view: 2, trigger: 3 }

export const restoreDatabase = async (client: Client, backupFile: string) => {
  assertBackupFile(backupFile)
  await client.execute('PRAGMA foreign_keys=OFF')
  await client.execute({ sql: 'ATTACH DATABASE ? AS backup', args: [backupFile] })
  const transaction = await client.transaction('write')
  try {
    const current = await transaction.execute(
      "SELECT type, name FROM main.sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY type DESC"
    )
    for (const row of current.rows) {
      await transaction.execute(
        `DROP ${String(row.type).toUpperCase()} main.${quote(String(row.name))}`
      )
    }
    const objects = await transaction.execute(
      "SELECT type, name, sql FROM backup.sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'"
    )
    const ordered = [...objects.rows].sort(
      (a, b) => CREATE_ORDER[String(a.type)] - CREATE_ORDER[String(b.type)]
    )
    for (const row of ordered) {
      await transaction.execute(String(row.sql))
      if (row.type === 'table') {
        const table = quote(String(row.name))
        await transaction.execute(`INSERT INTO main.${table} SELECT * FROM backup.${table}`)
      }
    }
    await transaction.commit()
  } catch (error) {
    await transaction.rollback()
    throw error
  } finally {
    transaction.close()
  }
}

export const replaceDatabaseFile = (backupFile: string, file: string) => {
  assertBackupFile(backupFile)
  mkdirSync(path.dirname(file), { recursive: true })
  rmSync(`${file}-wal`, { force: true })
  rmSync(`${file}-shm`, { force: true })
  copyFileSync(backupFile, file)
}
