import { dialog, type BrowserWindow } from 'electron'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { backupFileName, isSqliteFile, replaceDatabaseFile } from '../../server/src/db/backup'
import { backupsDir, databaseFile } from './paths'
import { backupThroughServer, restoreThroughServer, type RunningServer } from './serverProcess'

const BACKUP_FILTERS = [{ name: 'Hunchbench backup', extensions: ['db'] }]

export const backUpDatabase = async (
  server: RunningServer | undefined,
  window?: BrowserWindow
): Promise<string | null> => {
  if (!server) {
    throw new Error('Back up from a terminal while developing: run `yarn db:backup` in server/.')
  }
  mkdirSync(backupsDir(), { recursive: true })
  const options = {
    title: 'Back up database',
    defaultPath: path.join(backupsDir(), backupFileName()),
    filters: BACKUP_FILTERS,
  }
  const { canceled, filePath } = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)
  if (canceled || !filePath) {
    return null
  }
  await backupThroughServer(server, filePath)
  return filePath
}

const chooseBackup = async (window?: BrowserWindow) => {
  const options = {
    title: 'Restore from backup',
    defaultPath: existsSync(backupsDir()) ? backupsDir() : undefined,
    filters: BACKUP_FILTERS,
    properties: ['openFile' as const],
  }
  const { canceled, filePaths } = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options)
  return canceled ? null : (filePaths[0] ?? null)
}

const confirmRestore = async (file: string, window?: BrowserWindow) => {
  const options = {
    type: 'warning' as const,
    buttons: ['Restore and restart', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    message: 'Replace your Hunchbench data with this backup?',
    detail: `${path.basename(file)}\n\nA copy of your current data is saved in the backups folder first. Hunchbench restarts afterwards.`,
  }
  const { response } = window
    ? await dialog.showMessageBox(window, options)
    : await dialog.showMessageBox(options)
  return response === 0
}

const saveCurrentData = async (server: RunningServer | undefined) => {
  const destination = path.join(backupsDir(), backupFileName(new Date(), 'before-restore'))
  if (server) {
    await backupThroughServer(server, destination)
    return
  }
  if (existsSync(databaseFile())) {
    mkdirSync(backupsDir(), { recursive: true })
    copyFileSync(databaseFile(), destination)
  }
}

export const restoreFromBackup = async ({
  server,
  window,
  stop,
}: {
  server: RunningServer | undefined
  window?: BrowserWindow
  stop: () => Promise<void>
}) => {
  const file = await chooseBackup(window)
  if (!file) {
    return false
  }
  if (!isSqliteFile(file)) {
    throw new Error(`${path.basename(file)} is not a Hunchbench database backup.`)
  }
  if (!(await confirmRestore(file, window))) {
    return false
  }
  await saveCurrentData(server)
  if (server) {
    await restoreThroughServer(server, file)
    return true
  }
  await stop()
  replaceDatabaseFile(file, databaseFile())
  return true
}
