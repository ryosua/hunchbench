import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadOrCreateKeyFile, writeKeyFile } from './secrets'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'hunchbench-key-'))
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('loadOrCreateKeyFile', () => {
  it('creates a 32 byte key readable only by the owner', () => {
    const file = path.join(dir, 'secret.key')

    expect(loadOrCreateKeyFile(file)).toHaveLength(32)
    expect(statSync(file).mode & 0o777).toBe(0o600)
  })

  it('reuses the key on later starts', () => {
    const file = path.join(dir, 'secret.key')

    expect(loadOrCreateKeyFile(file).equals(loadOrCreateKeyFile(file))).toBe(true)
  })

  it('reads a key copied from CREDENTIALS_ENCRYPTION_KEY', () => {
    const file = path.join(dir, 'secret.key')
    const raw = Buffer.alloc(32, 3).toString('base64')
    writeKeyFile(file, raw)

    expect(loadOrCreateKeyFile(file).toString('base64')).toBe(raw)
    expect(readFileSync(file, 'utf-8')).toBe(`${raw}\n`)
  })
})
