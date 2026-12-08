import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  buildAppEntry,
  claudeDesktopConfigPath,
  currentServerEntry,
  entryMatches,
  mergeServerEntry,
  parseDesktopConfig,
  writeServerEntry,
} from './claudeDesktop'

const entry = buildAppEntry({
  executable: '/Applications/Hunchbench.app/Contents/MacOS/Hunchbench',
  mcpScript: '/Applications/Hunchbench.app/Contents/Resources/server/mcp.js',
  databaseFile: '/Users/me/Library/Application Support/Hunchbench/hunchbench.db',
})

describe('buildAppEntry', () => {
  it('runs the MCP server with the app binary as Node against the app database', () => {
    expect(entry).toEqual({
      command: '/Applications/Hunchbench.app/Contents/MacOS/Hunchbench',
      args: ['/Applications/Hunchbench.app/Contents/Resources/server/mcp.js'],
      env: {
        ELECTRON_RUN_AS_NODE: '1',
        HUNCHBENCH_DB: '/Users/me/Library/Application Support/Hunchbench/hunchbench.db',
      },
    })
  })
})

describe('claudeDesktopConfigPath', () => {
  it('finds the config for each OS', () => {
    expect(claudeDesktopConfigPath('darwin', {}, '/Users/me')).toBe(
      path.join('/Users/me/Library/Application Support/Claude/claude_desktop_config.json')
    )
    expect(claudeDesktopConfigPath('win32', { APPDATA: '/Roaming' }, '/home')).toBe(
      path.join('/Roaming/Claude/claude_desktop_config.json')
    )
    expect(claudeDesktopConfigPath('linux', {}, '/home/me')).toBe(
      path.join('/home/me/.config/Claude/claude_desktop_config.json')
    )
  })
})

describe('parseDesktopConfig', () => {
  it('treats a missing or empty file as an empty config', () => {
    expect(parseDesktopConfig(null)).toEqual({})
    expect(parseDesktopConfig('  \n')).toEqual({})
  })

  it('rejects a file that is not a JSON object', () => {
    expect(() => parseDesktopConfig('[]')).toThrow('not a JSON object')
    expect(() => parseDesktopConfig('{ broken')).toThrow()
  })
})

describe('mergeServerEntry', () => {
  it('adds the server while keeping other servers and settings', () => {
    const config = {
      preferences: { theme: 'dark' },
      mcpServers: { 'job-search-assistant': { command: 'node', args: ['jsa.js'] } },
    }

    expect(mergeServerEntry(config, entry)).toEqual({
      preferences: { theme: 'dark' },
      mcpServers: {
        'job-search-assistant': { command: 'node', args: ['jsa.js'] },
        hunchbench: entry,
      },
    })
  })

  it('replaces an older entry for this app', () => {
    const config = { mcpServers: { hunchbench: { command: 'old' } } }

    expect(mergeServerEntry(config, entry).mcpServers).toEqual({ hunchbench: entry })
  })

  it('creates the server list when there is none', () => {
    expect(mergeServerEntry({}, entry)).toEqual({ mcpServers: { hunchbench: entry } })
  })
})

describe('entryMatches', () => {
  it('matches an entry pointing at the same app and database', () => {
    expect(entryMatches(currentServerEntry(mergeServerEntry({}, entry)), entry)).toBe(true)
  })

  it('does not match a missing entry or one pointing somewhere else', () => {
    expect(entryMatches(currentServerEntry({}), entry)).toBe(false)
    expect(
      entryMatches({ ...entry, args: ['/Users/me/Downloads/Hunchbench.app/mcp.js'] }, entry)
    ).toBe(false)
  })
})

describe('writeServerEntry', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-claude-'))
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('keeps a .bak copy of the old config and merges the entry in', () => {
    const configPath = path.join(dir, 'claude_desktop_config.json')
    writeFileSync(configPath, JSON.stringify({ mcpServers: { other: { command: 'x' } } }))

    const result = writeServerEntry(configPath, entry)

    expect(result.backupPath).toBe(`${configPath}.bak`)
    expect(JSON.parse(readFileSync(`${configPath}.bak`, 'utf-8'))).toEqual({
      mcpServers: { other: { command: 'x' } },
    })
    expect(JSON.parse(readFileSync(configPath, 'utf-8')).mcpServers).toEqual({
      other: { command: 'x' },
      hunchbench: entry,
    })
  })

  it('creates the config when Claude Desktop has none yet', () => {
    const configPath = path.join(dir, 'Claude', 'claude_desktop_config.json')

    expect(writeServerEntry(configPath, entry).backupPath).toBeNull()
    expect(JSON.parse(readFileSync(configPath, 'utf-8'))).toEqual({
      mcpServers: { hunchbench: entry },
    })
  })
})
