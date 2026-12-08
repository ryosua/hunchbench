import { app, dialog, type BrowserWindow } from 'electron'
import { existsSync } from 'node:fs'
import path from 'node:path'
import {
  buildAppEntry,
  claudeDesktopConfigPath,
  currentServerEntry,
  entryMatches,
  readDesktopConfig,
  SERVER_NAME,
  writeServerEntry,
  type McpServerEntry,
} from '../../server/src/claudeDesktop'
import { databaseFile, mcpEntry } from './paths'

export type ClaudeDesktopStatus = {
  configPath: string
  claudeInstalled: boolean
  connected: boolean
  otherCommand: string | null
  preview: string
}

const APPIMAGE_LOADER =
  "import(require('node:url').pathToFileURL(require('node:path').join(require('node:path').dirname(process.execPath), 'resources', 'server', 'mcp.js')).href)"

export const appServerEntry = (): McpServerEntry => {
  const entry = buildAppEntry({
    executable: process.execPath,
    mcpScript: mcpEntry(),
    databaseFile: databaseFile(),
  })
  return process.env.APPIMAGE
    ? { ...entry, command: process.env.APPIMAGE, args: ['-e', APPIMAGE_LOADER] }
    : entry
}

export const claudeDesktopStatus = (): ClaudeDesktopStatus => {
  const configPath = claudeDesktopConfigPath()
  const wanted = appServerEntry()
  const current = currentServerEntry(readDesktopConfig(configPath))
  const connected = entryMatches(current, wanted)
  return {
    configPath,
    claudeInstalled: existsSync(path.dirname(configPath)),
    connected,
    otherCommand:
      current && !connected ? [current.command, ...(current.args ?? [])].join(' ') : null,
    preview: JSON.stringify({ mcpServers: { [SERVER_NAME]: wanted } }, null, 2),
  }
}

export const connectClaudeDesktop = () =>
  writeServerEntry(claudeDesktopConfigPath(), appServerEntry())

export const offerToFixClaudeEntry = async (window: BrowserWindow) => {
  if (!app.isPackaged) {
    return
  }
  const status = claudeDesktopStatus()
  if (status.connected || !status.otherCommand) {
    return
  }
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    buttons: ['Point it at this app', 'Leave it'],
    defaultId: 0,
    cancelId: 1,
    message: 'Claude Desktop is set up for a different copy of Hunchbench',
    detail: `Claude Desktop's "${SERVER_NAME}" tools run:\n${status.otherCommand}\n\nThat is another copy of the app or a development build. Point them at this app instead? Restart Claude Desktop afterwards.`,
  })
  if (response === 0) {
    connectClaudeDesktop()
  }
}
