import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { dataDir } from '../config.js'

const ALGORITHM = 'aes-256-gcm'
const VERSION = 'v1'

export const SECRET_KEY_FILE = 'secret.key'

export class MissingEncryptionKeyError extends Error {}

export const encryptionKeyFrom = (
  raw: string | undefined,
  source = 'CREDENTIALS_ENCRYPTION_KEY'
): Buffer => {
  if (!raw) {
    throw new MissingEncryptionKeyError(
      `${source} is not set on the server. Generate one with \`openssl rand -base64 32\`.`
    )
  }
  const key = Buffer.from(raw, 'base64')
  if (key.length !== 32) {
    throw new MissingEncryptionKeyError(
      `${source} must be 32 bytes, base64 encoded (\`openssl rand -base64 32\`).`
    )
  }
  return key
}

export const writeKeyFile = (file: string, raw: string) => {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, `${raw}\n`, { mode: 0o600, flag: 'wx' })
  chmodSync(file, 0o600)
}

export const loadOrCreateKeyFile = (file: string): Buffer => {
  if (!existsSync(file)) {
    try {
      writeKeyFile(file, randomBytes(32).toString('base64'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  return encryptionKeyFrom(readFileSync(file, 'utf-8').trim(), file)
}

export const encryptSecret = (plaintext: string, key: Buffer): string => {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return [VERSION, iv, cipher.getAuthTag(), encrypted]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64')))
    .join(':')
}

export const decryptSecret = (stored: string, key: Buffer): string => {
  const [version, iv, tag, encrypted] = stored.split(':')
  if (version !== VERSION || !iv || !tag || encrypted === undefined) {
    throw new Error('The saved secret is in an unknown format. Enter it again.')
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64')),
    decipher.final(),
  ]).toString('utf8')
}

let cachedKey: Buffer | undefined

export const serverKey = () =>
  (cachedKey ??= process.env.CREDENTIALS_ENCRYPTION_KEY
    ? encryptionKeyFrom(process.env.CREDENTIALS_ENCRYPTION_KEY)
    : loadOrCreateKeyFile(path.join(dataDir(), SECRET_KEY_FILE)))
