import { app } from 'electron'
import path from 'node:path'

export const serverDir = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.join(app.getAppPath(), 'build', 'server')

export const serverEntry = () => path.join(serverDir(), 'server.js')

export const mcpEntry = () => path.join(serverDir(), 'mcp.js')
