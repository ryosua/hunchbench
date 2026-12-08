import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  shell,
  type IpcMainInvokeEvent,
} from 'electron'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { backUpDatabase, restoreFromBackup } from './backups'
import { claudeDesktopStatus, connectClaudeDesktop, offerToFixClaudeEntry } from './claude'
import { buildMenu, configureAboutPanel } from './menu'
import { databaseFile, dataDir, devDockIcon, serverEntry, webDir, windowIcon } from './paths'
import { startServer, stopServer, type RunningServer } from './serverProcess'

const TOKEN_HEADER = 'x-hunchbench-token'
const devUrl = process.env.HUNCHBENCH_DEV_URL

let server: RunningServer | undefined
let mainWindow: BrowserWindow | undefined
let origin: string | undefined

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const sendTokenWithApiRequests = (apiOrigin: string, token: string) =>
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) =>
    callback({
      requestHeaders: details.url.startsWith(`${apiOrigin}/graphql`)
        ? { ...details.requestHeaders, [TOKEN_HEADER]: token }
        : details.requestHeaders,
    })
  )

const createWindow = (appOrigin: string) => {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Hunchbench',
    icon: process.platform === 'linux' ? windowIcon() : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appOrigin)) {
      event.preventDefault()
      shell.openExternal(url)
    }
  })
  window.on('closed', () => {
    mainWindow = undefined
  })
  window.loadURL(`${appOrigin}/`)
  return window
}

const stopRunningServer = async () => {
  const running = server
  server = undefined
  if (running) {
    await stopServer(running)
  }
}

const relaunch = () => {
  app.relaunch()
  app.exit(0)
}

const restore = async () => {
  const restored = await restoreFromBackup({ server, window: mainWindow, stop: stopRunningServer })
  if (restored) {
    relaunch()
  }
  return restored
}

const runFromMenu = (action: () => Promise<unknown>) => () => {
  action().catch((error) => dialog.showErrorBox('Hunchbench', messageOf(error)))
}

const fromAppWindow =
  <Result>(handler: () => Result | Promise<Result>) =>
  (event: IpcMainInvokeEvent) => {
    if (!origin || !event.senderFrame?.url.startsWith(origin)) {
      throw new Error('Not allowed')
    }
    return handler()
  }

const registerIpc = () => {
  ipcMain.handle('claude:status', fromAppWindow(claudeDesktopStatus))
  ipcMain.handle('claude:connect', fromAppWindow(connectClaudeDesktop))
  ipcMain.handle(
    'db:backup',
    fromAppWindow(() => backUpDatabase(server, mainWindow))
  )
  ipcMain.handle('db:restore', fromAppWindow(restore))
}

const startApp = async () => {
  if (devUrl) {
    return devUrl
  }
  const apiToken = randomBytes(32).toString('hex')
  server = await startServer(serverEntry(), {
    PORT: '0',
    HOST: '127.0.0.1',
    HUNCHBENCH_DB: databaseFile(),
    HUNCHBENCH_STATIC_DIR: webDir(),
    HUNCHBENCH_API_TOKEN: apiToken,
  })
  const serverOrigin = `http://127.0.0.1:${server.port}`
  sendTokenWithApiRequests(serverOrigin, apiToken)
  return serverOrigin
}

const isLocked = (error: unknown) => /SQLITE_BUSY|database is locked/i.test(messageOf(error))

const handleLockedDatabase = async () => {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Try Again', 'Quit'],
    defaultId: 0,
    cancelId: 1,
    message: 'Another program is using your Hunchbench data',
    detail:
      'Claude Desktop, or another copy of Hunchbench, has the database open and busy. Quit and reopen Claude Desktop, then click Try Again.',
  })
  if (response === 0) {
    relaunch()
    return
  }
  app.quit()
}

const handleStartFailure = async (error: unknown) => {
  if (isLocked(error)) {
    await handleLockedDatabase()
    return
  }
  const { response } = await dialog.showMessageBox({
    type: 'error',
    buttons: ['Quit', 'Restore from Backup…'],
    defaultId: 0,
    cancelId: 0,
    message: 'Hunchbench could not start',
    detail: messageOf(error),
  })
  if (response === 1 && (await restore().catch(() => false))) {
    return
  }
  app.quit()
}

const start = async () => {
  if (!app.isPackaged) app.dock?.setIcon(devDockIcon())
  configureAboutPanel()
  buildMenu({
    backUp: runFromMenu(() => backUpDatabase(server, mainWindow)),
    restore: runFromMenu(restore),
    openSettings: () => {
      if (mainWindow && origin) {
        mainWindow.loadURL(`${origin}/settings`)
      }
    },
    showDataFolder: runFromMenu(() => shell.openPath(path.dirname(databaseFile()))),
  })
  registerIpc()
  try {
    origin = await startApp()
  } catch (error) {
    await handleStartFailure(error)
    return
  }
  const window = createWindow(origin)
  mainWindow = window
  window.webContents.once('did-finish-load', () => {
    offerToFixClaudeEntry(window).catch(() => undefined)
  })
}

app.setPath('sessionData', path.join(dataDir(), 'Electron'))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(start)

  app.on('window-all-closed', () => app.quit())

  process.on('SIGTERM', () => app.quit())

  app.on('will-quit', (event) => {
    if (server) {
      event.preventDefault()
      stopRunningServer().finally(() => app.quit())
    }
  })
}
