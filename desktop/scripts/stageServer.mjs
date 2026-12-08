import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { smokeTestMcp } from './smokeTest.mjs'

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const rootDir = path.resolve(desktopDir, '..')
const serverDir = path.join(rootDir, 'server')
const outDir = path.join(desktopDir, 'build', 'server')

const externalPackages = ['@google-analytics/data', 'libsql']

const requireBuilt = (file, command) => {
  if (!existsSync(file)) {
    console.error(`${file} is missing. Run \`${command}\` first.`)
    process.exit(1)
  }
}

const installedVersion = (name) =>
  JSON.parse(readFileSync(path.join(serverDir, 'node_modules', name, 'package.json'), 'utf-8'))
    .version

requireBuilt(path.join(serverDir, 'dist', 'index.js'), 'yarn --cwd server build')
requireBuilt(path.join(rootDir, 'dist', 'index.html'), 'yarn build')

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

await build({
  entryPoints: {
    server: path.join(serverDir, 'dist', 'index.js'),
    mcp: path.join(serverDir, 'dist', 'mcp', 'index.js'),
  },
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: externalPackages,
  banner: {
    js: "import { createRequire as __hunchbenchRequire } from 'node:module'; const require = __hunchbenchRequire(import.meta.url);",
  },
  logLevel: 'warning',
})

copyFileSync(path.join(serverDir, 'src', 'schema.graphql'), path.join(outDir, 'schema.graphql'))
cpSync(path.join(rootDir, 'dist'), path.join(outDir, 'web'), { recursive: true })
cpSync(path.join(serverDir, 'prisma', 'migrations'), path.join(outDir, 'prisma', 'migrations'), {
  recursive: true,
})

writeFileSync(
  path.join(outDir, 'package.json'),
  `${JSON.stringify(
    {
      name: 'hunchbench-server',
      private: true,
      type: 'module',
      dependencies: Object.fromEntries(
        externalPackages.map((name) => [name, installedVersion(name)])
      ),
    },
    null,
    2
  )}\n`
)

execFileSync('yarn', ['install', '--production', '--no-lockfile', '--non-interactive'], {
  cwd: outDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})

await smokeTestMcp(path.join(outDir, 'mcp.js'))

console.log(`Staged the server in ${outDir}`)
