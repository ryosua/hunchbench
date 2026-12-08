import { app, BrowserWindow, dialog } from 'electron'
import path from 'node:path'
import { databaseFile, dataDir, serverEntry } from './paths'
import { startServer, stopServer, type RunningServer } from './serverProcess'

let server: RunningServer | undefined

const createWindow = (url: string) => {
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
  window.loadURL(url)
  return window
}

const start = async () => {
  try {
    server = await startServer(serverEntry(), {
      PORT: '0',
      HOST: '127.0.0.1',
      HUNCHBENCH_DB: databaseFile(),
    })
    createWindow(`http://127.0.0.1:${server.port}/`)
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
