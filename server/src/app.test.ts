import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app'

let dir: string
let server: http.Server
let stop: () => Promise<void>
let base: string

const graphql = (headers: Record<string, string> = {}) =>
  fetch(`${base}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ query: '{ __typename }' }),
  })

beforeAll(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-app-'))
  writeFileSync(path.join(dir, 'index.html'), '<div id="root"></div>')
  writeFileSync(path.join(dir, 'app.js'), 'console.log(1)')
  const created = await createApp({ staticDir: dir, apiToken: 'launch-token' })
  stop = created.stop
  server = http.createServer(created.app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await stop()
  rmSync(dir, { recursive: true, force: true })
})

describe('createApp', () => {
  it('answers GraphQL at /graphql with the launch token', async () => {
    const response = await graphql({ 'x-hunchbench-token': 'launch-token' })

    expect(await response.json()).toEqual({ data: { __typename: 'Query' } })
  })

  it('refuses GraphQL without the token or with a wrong one', async () => {
    expect((await graphql()).status).toBe(401)
    expect((await graphql({ 'x-hunchbench-token': 'guess' })).status).toBe(401)
  })

  it('serves the built web app and falls back to index.html for app routes', async () => {
    expect(await (await fetch(`${base}/app.js`)).text()).toBe('console.log(1)')
    expect(await (await fetch(`${base}/ideas/abc/test-cards`)).text()).toContain('id="root"')
  })

  it('sends no CORS headers to other origins', async () => {
    const response = await fetch(`${base}/graphql`, {
      method: 'OPTIONS',
      headers: { origin: 'https://example.com', 'access-control-request-method': 'POST' },
    })

    expect(response.headers.get('access-control-allow-origin')).toBeNull()
  })
})
