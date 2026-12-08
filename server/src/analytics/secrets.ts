import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const VERSION = 'v1'

export class MissingEncryptionKeyError extends Error {}

export const encryptionKeyFrom = (raw: string | undefined): Buffer => {
  if (!raw) {
    throw new MissingEncryptionKeyError(
      'CREDENTIALS_ENCRYPTION_KEY is not set on the server. Generate one with `openssl rand -base64 32`.'
    )
  }
  const key = Buffer.from(raw, 'base64')
  if (key.length !== 32) {
    throw new MissingEncryptionKeyError(
      'CREDENTIALS_ENCRYPTION_KEY must be 32 bytes, base64 encoded (`openssl rand -base64 32`).'
    )
  }
  return key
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

export const serverKey = () => encryptionKeyFrom(process.env.CREDENTIALS_ENCRYPTION_KEY)
