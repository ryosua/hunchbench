import { describe, expect, it } from 'vitest'
import { buildServerEntry, mergeServerEntry, parseDesktopConfig } from './mcpConfig'

const entry = buildServerEntry({
  nodePath: '/usr/local/bin/node',
  entryPath: '/repo/server/dist/mcp/index.js',
  graphqlUrl: 'http://localhost:4000/',
})

describe('buildServerEntry', () => {
  it('runs the built MCP server with node and points it at the API', () => {
    expect(entry).toEqual({
      command: '/usr/local/bin/node',
      args: ['/repo/server/dist/mcp/index.js'],
      env: { GRAPHQL_URL: 'http://localhost:4000/' },
    })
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
