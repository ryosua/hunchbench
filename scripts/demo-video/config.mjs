import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
export const OUT = path.join(HERE, 'out')
export const VOICE_DIR = path.join(OUT, 'voice')
export const VIDEO_DIR = path.join(OUT, 'video')
export const API_URL = `http://localhost:${process.env.API_PORT ?? 4100}/graphql`
export const WEB_URL = `http://localhost:${process.env.WEB_PORT ?? 5287}`

export const readJson = (file) => JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8'))
export const writeJson = (file, data) => {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(data, null, 2))
}

export const elevenLabsKey = () => {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim()
  const file = path.join(os.homedir(), '.elevenlabs_key')
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim()
  throw new Error('Set ELEVENLABS_API_KEY or save the key to ~/.elevenlabs_key')
}
