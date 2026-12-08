import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { watchMain } from './buildMain.mjs'

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const rootDir = path.resolve(desktopDir, '..')
const devPort = process.env.HUNCHBENCH_DEV_PORT ?? '5183'
const devUrl = `http://localhost:${devPort}`
const electronBinary = createRequire(import.meta.url)('electron')
const shell = process.platform === 'win32'

const children = new Set()

const run = (command, args, options) => {
  const child = spawn(command, args, { stdio: 'inherit', shell, ...options })
  children.add(child)
  child.on('exit', () => children.delete(child))
  return child
}

const stopAll = (code = 0) => {
  children.forEach((child) => child.kill())
  process.exit(code)
}

const stopIfItFails = (name, child) =>
  child.on('exit', (code) => {
    if (code) {
      console.error(`${name} stopped with code ${code}, so desktop:dev is stopping too.`)
      stopAll(1)
    }
  })

process.on('SIGINT', () => stopAll())
process.on('SIGTERM', () => stopAll())

const waitFor = async (url) => {
  for (;;) {
    try {
      await fetch(url)
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
}

stopIfItFails('The API', run('yarn', ['dev'], { cwd: path.join(rootDir, 'server') }))
stopIfItFails('Vite', run('yarn', ['dev', '--port', devPort, '--strictPort'], { cwd: rootDir }))

let electron

const restartElectron = () => {
  if (electron) {
    electron.removeAllListeners('exit')
    electron.kill()
  }
  electron = run(electronBinary, ['.'], {
    cwd: desktopDir,
    shell: false,
    env: { ...process.env, HUNCHBENCH_DEV_URL: devUrl },
  })
  electron.on('exit', (code) => {
    if (code !== null) stopAll()
  })
}

await Promise.all([
  waitFor(devUrl),
  waitFor(`http://localhost:${process.env.PORT ?? 4000}/graphql`),
])
await watchMain(restartElectron)
