import { spawnSync } from 'child_process'
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { SERVER_NAME, buildServerEntry, mergeServerEntry, parseDesktopConfig } from './mcpConfig.js'

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entryPath = path.join(serverRoot, 'dist', 'mcp', 'index.js')
const graphqlUrl = process.env.GRAPHQL_URL ?? `http://localhost:${process.env.PORT ?? 4000}/`
const entry = buildServerEntry({ nodePath: process.execPath, entryPath, graphqlUrl })

const desktopConfigDir = () => {
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Claude')
  }
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude')
  }
  return path.join(os.homedir(), '.config', 'Claude')
}

const installInClaudeDesktop = () => {
  const configDir = desktopConfigDir()
  if (!existsSync(configDir)) {
    console.log(`- Claude Desktop: skipped, ${configDir} does not exist (is it installed?)`)
    return
  }

  const configPath = path.join(configDir, 'claude_desktop_config.json')
  const exists = existsSync(configPath)
  const config = parseDesktopConfig(exists ? readFileSync(configPath, 'utf-8') : null)

  if (exists) {
    copyFileSync(configPath, path.join(configDir, 'claude_desktop_config.backup.json'))
  }
  writeFileSync(configPath, `${JSON.stringify(mergeServerEntry(config, entry), null, 2)}\n`, {
    mode: exists ? statSync(configPath).mode : 0o600,
  })

  console.log(`- Claude Desktop: added "${SERVER_NAME}" to ${configPath}`)
  if (exists) {
    console.log('  The previous config is saved as claude_desktop_config.backup.json')
  }
  console.log('  Quit and reopen Claude Desktop to load it.')
}

const runClaude = (args: string[]) =>
  spawnSync('claude', args, { encoding: 'utf-8', shell: process.platform === 'win32' })

const installInClaudeCode = () => {
  if (runClaude(['--version']).status !== 0) {
    console.log('- Claude Code: skipped, the `claude` command was not found')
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
  if (result.status !== 0) {
    console.log(`- Claude Code: failed to add the server\n${result.stderr || result.stdout}`)
    process.exitCode = 1
    return
  }
  console.log(`- Claude Code: added "${SERVER_NAME}" for all your projects (user scope)`)
}

if (!existsSync(entryPath)) {
  console.error(`${entryPath} is missing. Run \`yarn build\` first.`)
  process.exit(1)
}

console.log(`Installing the ${SERVER_NAME} MCP server (API: ${graphqlUrl})`)
installInClaudeDesktop()
installInClaudeCode()
console.log('Keep the API running (`yarn dev` or `yarn start`) while you use the tools.')
