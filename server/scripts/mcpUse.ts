import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SERVER_NAME,
  buildAppEntry,
  buildDevEntry,
  claudeDesktopConfigPath,
  writeServerEntry,
  type McpServerEntry,
} from '../src/claudeDesktop.js'
import { databasePath } from '../src/config.js'

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const appLayout = (appPath: string) =>
  appPath.endsWith('.app')
    ? {
        executable: path.join(appPath, 'Contents', 'MacOS', 'Hunchbench'),
        mcpScript: path.join(appPath, 'Contents', 'Resources', 'server', 'mcp.js'),
      }
    : {
        executable: appPath,
        mcpScript: path.join(path.dirname(appPath), 'resources', 'server', 'mcp.js'),
      }

const installedAppCandidates = () => {
  if (process.env.HUNCHBENCH_APP) {
    return [process.env.HUNCHBENCH_APP]
  }
  if (process.platform === 'darwin') {
    return [
      '/Applications/Hunchbench.app',
      path.join(os.homedir(), 'Applications', 'Hunchbench.app'),
    ]
  }
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local')
    return [path.join(localAppData, 'Programs', 'Hunchbench', 'Hunchbench.exe')]
  }
  return []
}

const appEntry = (): McpServerEntry => {
  const layout = installedAppCandidates()
    .map(appLayout)
    .find((candidate) => existsSync(candidate.mcpScript))
  if (!layout) {
    throw new Error(
      'Could not find the installed Hunchbench app. Install it, or set HUNCHBENCH_APP to its path (the .app on macOS, Hunchbench.exe on Windows).'
    )
  }
  return buildAppEntry({ ...layout, databaseFile: databasePath() })
}

const devEntry = (): McpServerEntry => {
  const entryPath = path.join(serverRoot, 'dist', 'mcp', 'index.js')
  if (!existsSync(entryPath)) {
    throw new Error(`${entryPath} is missing. Run \`yarn build\` first.`)
  }
  return buildDevEntry({
    nodePath: process.execPath,
    entryPath,
    env: { GRAPHQL_URL: process.env.GRAPHQL_URL ?? 'http://localhost:4000/graphql' },
  })
}

const runClaude = (args: string[]) =>
  spawnSync('claude', args, { encoding: 'utf-8', shell: process.platform === 'win32' })

const updateClaudeCode = (entry: McpServerEntry) => {
  if (runClaude(['--version']).status !== 0) {
    return
  }
  runClaude(['mcp', 'remove', SERVER_NAME, '--scope', 'user'])
  const result = runClaude([
    'mcp',
    'add-json',
    SERVER_NAME,
    JSON.stringify(entry),
    '--scope',
    'user',
  ])
  console.log(
    result.status === 0
      ? `- Claude Code: updated "${SERVER_NAME}" (user scope). Start a new session to load it.`
      : `- Claude Code: could not update "${SERVER_NAME}"\n${result.stderr || result.stdout}`
  )
}

const modes: Record<string, () => McpServerEntry> = { dev: devEntry, app: appEntry }

const main = () => {
  const mode = process.argv[2] ?? ''
  const build = modes[mode]
  if (!build) {
    throw new Error('Usage: mcpUse.ts <dev|app>')
  }
  const entry = build()
  const { configPath, backupPath } = writeServerEntry(claudeDesktopConfigPath(), entry)
  console.log(`- Claude Desktop: "${SERVER_NAME}" now runs ${entry.args[0]}`)
  console.log(`  Updated ${configPath}${backupPath ? ` (previous config in ${backupPath})` : ''}`)
  console.log('  Quit and reopen Claude Desktop to load it.')
  updateClaudeCode(entry)
}

try {
  main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
