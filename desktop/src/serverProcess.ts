import { utilityProcess, type UtilityProcess } from 'electron'

export type ServerMessage =
  | { type: 'ready'; port: number }
  | { type: 'error'; message: string }
  | { type: 'reply'; id: number; ok: boolean; message?: string }

export type RunningServer = {
  child: UtilityProcess
  port: number
}

export const startServer = (entry: string, env: Record<string, string>) =>
  new Promise<RunningServer>((resolve, reject) => {
    const child = utilityProcess.fork(entry, [], {
      env: { ...process.env, ...env },
      stdio: 'inherit',
      serviceName: 'Hunchbench Server',
    })

    const onExit = (code: number) => reject(new Error(`The server stopped with code ${code}`))

    child.on('exit', onExit)
    child.on('message', (message: ServerMessage) => {
      if (message.type === 'ready') {
        child.off('exit', onExit)
        resolve({ child, port: message.port })
      }
      if (message.type === 'error') {
        child.off('exit', onExit)
        child.kill()
        reject(new Error(message.message))
      }
    })
  })

export const stopServer = (server: RunningServer) =>
  new Promise<void>((resolve) => {
    server.child.once('exit', () => resolve())
    if (!server.child.kill()) {
      resolve()
    }
  })
