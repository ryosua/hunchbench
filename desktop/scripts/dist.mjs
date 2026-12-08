import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { version } = JSON.parse(readFileSync(path.join(desktopDir, '..', 'package.json'), 'utf-8'))

execFileSync(
  'electron-builder',
  [`-c.extraMetadata.version=${version}`, ...process.argv.slice(2)],
  { cwd: desktopDir, stdio: 'inherit', shell: process.platform === 'win32' }
)
