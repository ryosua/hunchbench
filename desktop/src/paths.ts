import { app } from 'electron'
import path from 'node:path'

export const DATABASE_FILE = 'hunchbench.db'

export const serverDir = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.join(app.getAppPath(), 'build', 'server')

export const serverEntry = () => path.join(serverDir(), 'server.js')

export const mcpEntry = () => path.join(serverDir(), 'mcp.js')

export const dataDir = () => app.getPath('userData')

export const databaseFile = () => process.env.HUNCHBENCH_DB ?? path.join(dataDir(), DATABASE_FILE)

export const backupsDir = () => path.join(path.dirname(databaseFile()), 'backups')

export const webDir = () => path.join(serverDir(), 'web')

export const windowIcon = () => path.join(app.getAppPath(), 'icons', 'icon.png')

export const devDockIcon = () => path.join(app.getAppPath(), 'icons', 'icon-mac.png')
