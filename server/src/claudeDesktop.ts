import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const SERVER_NAME = 'hunchbench'

export type McpServerEntry = {
  command: string
  args: string[]
  env: Record<string, string>
}

export type DesktopConfig = Record<string, unknown> & { mcpServers?: Record<string, unknown> }

type Env = Record<string, string | undefined>

export const claudeDesktopConfigDir = (
  platform: NodeJS.Platform = process.platform,
  env: Env = process.env,
  home: string = os.homedir()
) => {
  if (platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'Claude')
  }
  if (platform === 'win32') {
    return path.join(env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), 'Claude')
  }
  return path.join(env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'Claude')
}

export const claudeDesktopConfigPath = (
  platform: NodeJS.Platform = process.platform,
  env: Env = process.env,
  home: string = os.homedir()
) => path.join(claudeDesktopConfigDir(platform, env, home), 'claude_desktop_config.json')

export const buildAppEntry = ({
  executable,
  mcpScript,
  databaseFile,
}: {
  executable: string
  mcpScript: string
  databaseFile: string
}): McpServerEntry => ({
  command: executable,
  args: [mcpScript],
  env: { ELECTRON_RUN_AS_NODE: '1', HUNCHBENCH_DB: databaseFile },
})

export const buildDevEntry = ({
  nodePath,
  entryPath,
  env,
}: {
  nodePath: string
  entryPath: string
  env: Record<string, string>
}): McpServerEntry => ({ command: nodePath, args: [entryPath], env })

export const parseDesktopConfig = (text: string | null): DesktopConfig => {
  if (!text?.trim()) {
    return {}
  }
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('The Claude Desktop config is not a JSON object')
  }
  return parsed as DesktopConfig
}

export const mergeServerEntry = (config: DesktopConfig, entry: McpServerEntry): DesktopConfig => ({
  ...config,
  mcpServers: { ...(config.mcpServers ?? {}), [SERVER_NAME]: entry },
})

export const currentServerEntry = (config: DesktopConfig): Partial<McpServerEntry> | null => {
  const entry = config.mcpServers?.[SERVER_NAME]
  return typeof entry === 'object' && entry !== null ? (entry as Partial<McpServerEntry>) : null
}

export const entryMatches = (current: Partial<McpServerEntry> | null, wanted: McpServerEntry) =>
  current !== null &&
  current.command === wanted.command &&
  JSON.stringify(current.args ?? []) === JSON.stringify(wanted.args) &&
  Object.entries(wanted.env).every(([key, value]) => current.env?.[key] === value)

export const readDesktopConfig = (configPath: string) =>
  parseDesktopConfig(existsSync(configPath) ? readFileSync(configPath, 'utf-8') : null)

export const writeServerEntry = (configPath: string, entry: McpServerEntry) => {
  const exists = existsSync(configPath)
  const config = readDesktopConfig(configPath)
  const backupPath = `${configPath}.bak`
  mkdirSync(path.dirname(configPath), { recursive: true })
  if (exists) {
    copyFileSync(configPath, backupPath)
  }
  writeFileSync(configPath, `${JSON.stringify(mergeServerEntry(config, entry), null, 2)}\n`, {
    mode: exists ? statSync(configPath).mode : 0o600,
  })
  return { configPath, backupPath: exists ? backupPath : null }
}
