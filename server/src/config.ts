import os from 'node:os'
import path from 'node:path'

export const APP_NAME = 'Hunchbench'
export const DATABASE_FILE = 'hunchbench.db'

type Env = Record<string, string | undefined>

export const defaultDataDir = (
  platform: NodeJS.Platform = process.platform,
  env: Env = process.env,
  home: string = os.homedir()
) => {
  if (platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', APP_NAME)
  }
  if (platform === 'win32') {
    return path.join(env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), APP_NAME)
  }
  return path.join(env.XDG_CONFIG_HOME ?? path.join(home, '.config'), APP_NAME)
}

export const isPostgresUrl = (url: string) => /^postgres(ql)?:/.test(url)

export const pathFromDatabaseUrl = (url: string) => {
  if (isPostgresUrl(url)) {
    throw new Error(
      'DATABASE_URL points at Postgres, but Hunchbench now stores its data in SQLite. ' +
        'Copy your data with "yarn migrate:pg-to-sqlite" in server/ (see server/README.md), ' +
        'then remove DATABASE_URL from server/.env.'
    )
  }
  if (!url.startsWith('file:')) {
    throw new Error(
      `DATABASE_URL must be a SQLite file URL such as file:./hunchbench.db (got "${url.split(':')[0]}:...")`
    )
  }
  return path.resolve(url.slice('file:'.length).replace(/^\/\/(?=\/)/, ''))
}

export const databasePath = (env: Env = process.env) => {
  if (env.HUNCHBENCH_DB) {
    return path.resolve(env.HUNCHBENCH_DB)
  }
  if (env.DATABASE_URL) {
    return pathFromDatabaseUrl(env.DATABASE_URL)
  }
  return path.join(defaultDataDir(), DATABASE_FILE)
}

export const dataDir = (env: Env = process.env) => path.dirname(databasePath(env))

export const backupsDir = (env: Env = process.env) => path.join(dataDir(env), 'backups')

export const BUSY_TIMEOUT_MS = 5000

export const databaseUrl = (file: string) => `file:${file}`
