import { app, BrowserWindow, dialog, session, shell } from 'electron'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { databaseFile, dataDir, serverEntry, webDir } from './paths'
import { startServer, stopServer, type RunningServer } from './serverProcess'

const TOKEN_HEADER = 'x-hunchbench-token'

let server: RunningServer | undefined

const sendTokenWithApiRequests = (origin: string, token: string) =>
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) =>
    callback({
      requestHeaders: details.url.startsWith(`${origin}/graphql`)
        ? { ...details.requestHeaders, [TOKEN_HEADER]: token }
        : details.requestHeaders,
    })
  )

const createWindow = (origin: string) => {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Hunchbench',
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
    if (!url.startsWith(origin)) {
      event.preventDefault()
      shell.openExternal(url)
    }
  })
  window.loadURL(`${origin}/`)
  return window
}

const start = async () => {
  try {
    const apiToken = randomBytes(32).toString('hex')
    server = await startServer(serverEntry(), {
      PORT: '0',
      HOST: '127.0.0.1',
      HUNCHBENCH_DB: databaseFile(),
      HUNCHBENCH_STATIC_DIR: webDir(),
      HUNCHBENCH_API_TOKEN: apiToken,
    })
    const origin = `http://127.0.0.1:${server.port}`
    sendTokenWithApiRequests(origin, apiToken)
    createWindow(origin)
  } catch (error) {
    dialog.showErrorBox(
      'Hunchbench could not start',
      error instanceof Error ? error.message : String(error)
    )
    app.quit()
  }
}

app.setPath('sessionData', path.join(dataDir(), 'Electron'))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.whenReady().then(start)

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', (event) => {
    if (server) {
      event.preventDefault()
      const running = server
      server = undefined
      stopServer(running).finally(() => app.quit())
    }
  })
}
