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
  await client.execute({ sql: 'VACUUM INTO ?', args: [destination] })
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

export const restoreDatabase = (backupFile: string, file: string) => {
  if (!isSqliteFile(backupFile)) {
    throw new Error(`${backupFile} is not a Hunchbench database backup`)
  }
  mkdirSync(path.dirname(file), { recursive: true })
  rmSync(`${file}-wal`, { force: true })
  rmSync(`${file}-shm`, { force: true })
  copyFileSync(backupFile, file)
}
