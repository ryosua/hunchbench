import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { backupsDir, databasePath, defaultDataDir, pathFromDatabaseUrl } from './config'

describe('defaultDataDir', () => {
  it('uses Application Support on macOS', () => {
    expect(defaultDataDir('darwin', {}, '/Users/me')).toBe(
      path.join('/Users/me', 'Library', 'Application Support', 'Hunchbench')
    )
  })

  it('uses APPDATA on Windows', () => {
    expect(defaultDataDir('win32', { APPDATA: '/AppData/Roaming' }, '/home')).toBe(
      path.join('/AppData/Roaming', 'Hunchbench')
    )
  })

  it('uses XDG_CONFIG_HOME or ~/.config on Linux', () => {
    expect(defaultDataDir('linux', { XDG_CONFIG_HOME: '/xdg' }, '/home/me')).toBe(
      path.join('/xdg', 'Hunchbench')
    )
    expect(defaultDataDir('linux', {}, '/home/me')).toBe(
      path.join('/home/me', '.config', 'Hunchbench')
    )
  })
})

describe('databasePath', () => {
  it('prefers HUNCHBENCH_DB over DATABASE_URL', () => {
    expect(databasePath({ HUNCHBENCH_DB: '/data/a.db', DATABASE_URL: 'file:/data/b.db' })).toBe(
      path.resolve('/data/a.db')
    )
  })

  it('reads a file DATABASE_URL', () => {
    expect(databasePath({ DATABASE_URL: 'file:/data/b.db' })).toBe(path.resolve('/data/b.db'))
  })

  it('falls back to the app data folder', () => {
    expect(databasePath({})).toBe(path.join(defaultDataDir(), 'hunchbench.db'))
  })

  it('keeps backups next to the database', () => {
    expect(backupsDir({ HUNCHBENCH_DB: '/data/a.db' })).toBe(path.resolve('/data/backups'))
  })
})

describe('pathFromDatabaseUrl', () => {
  it('explains how to move off a Postgres DATABASE_URL', () => {
    expect(() =>
      pathFromDatabaseUrl('postgresql://postgres:secret@localhost:5432/postgres')
    ).toThrow(/yarn migrate:pg-to-sqlite/)
  })

  it('refuses other non-file URLs', () => {
    expect(() => pathFromDatabaseUrl('mysql://localhost/db')).toThrow(/must be a SQLite file URL/)
  })

  it('accepts file:// URLs', () => {
    expect(pathFromDatabaseUrl('file:///data/c.db')).toBe(path.resolve('/data/c.db'))
  })
})
