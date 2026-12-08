import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const messages = [
  {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'smoke', version: '1' },
    },
  },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_ideas', arguments: {} } },
]

export const smokeTestMcp = (mcpScript) =>
  new Promise((resolve, reject) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-smoke-'))
    const child = spawn(process.execPath, [mcpScript], {
      env: { ...process.env, HUNCHBENCH_DB: path.join(dir, 'hunchbench.db') },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let output = ''
    let errors = ''
    const timer = setTimeout(
      () => finish(new Error('The MCP server did not answer in time')),
      30000
    )
    const finish = (error) => {
      clearTimeout(timer)
      child.kill()
      rmSync(dir, { recursive: true, force: true })
      if (error) reject(new Error(`${error.message}\n${errors}`))
      else resolve()
    }
    child.stdout.on('data', (chunk) => {
      output += chunk
      const reply = output
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .find((message) => message.id === 2)
      if (!reply) return
      const text = reply.result?.content?.[0]?.text ?? ''
      finish(
        reply.result?.isError || !text.includes('Default Idea')
          ? new Error(`Unexpected reply: ${text}`)
          : null
      )
    })
    child.stderr.on('data', (chunk) => {
      errors += chunk
    })
    child.on('exit', (code) => finish(new Error(`The MCP server exited with code ${code}`)))
    child.stdin.write(messages.map((message) => JSON.stringify(message)).join('\n') + '\n')
  })
