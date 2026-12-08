import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { HERE, VOICE_DIR, elevenLabsKey } from './config.mjs'

const VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? 'EXAVITQu4vr4xnSDxMaL'
const MODEL_ID = process.env.ELEVENLABS_MODEL_ID ?? 'eleven_multilingual_v2'
const SAMPLE_RATE = 44100
const WINDOW = SAMPLE_RATE / 100
const REPROCESS = process.argv.includes('--reprocess')

const lines = fs
  .readFileSync(path.join(HERE, 'narration.txt'), 'utf8')
  .trim()
  .split('\n')
  .map((line) => {
    const [key, ...rest] = line.split('|')
    return { key: key.trim(), text: rest.join('|').trim() }
  })

const speak = async (index) => {
  const { text } = lines[index]
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': elevenLabsKey(), 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: MODEL_ID,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.15,
          use_speaker_boost: true,
        },
        previous_text: lines[index - 1]?.text,
        next_text: lines[index + 1]?.text,
      }),
    }
  )
  if (!response.ok) throw new Error(`ElevenLabs ${response.status}: ${await response.text()}`)
  return Buffer.from(await response.arrayBuffer())
}

const decode = (file) => {
  const result = spawnSync(
    ffmpeg,
    ['-loglevel', 'error', '-i', file, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 's16le', '-'],
    { maxBuffer: 1 << 28 }
  )
  if (result.status !== 0) throw new Error(result.stderr.toString())
  const samples = new Float32Array(result.stdout.length / 2)
  for (let i = 0; i < samples.length; i++) samples[i] = result.stdout.readInt16LE(i * 2) / 32768
  return samples
}

const envelope = (samples) => {
  const count = Math.ceil(samples.length / WINDOW)
  return Array.from({ length: count }, (_, w) => {
    let sum = 0
    const end = Math.min(samples.length, (w + 1) * WINDOW)
    for (let i = w * WINDOW; i < end; i++) sum += samples[i] * samples[i]
    return 20 * Math.log10(Math.sqrt(sum / WINDOW) + 1e-9)
  })
}

const trimBreaths = (samples) => {
  const db = envelope(samples)
  const loud = db.map((v, i) => (i < db.length - 6 && v > -32 ? i : -1)).filter((i) => i >= 0)
  const start = Math.max(0, (loud[0] - 4) * WINDOW)
  const end = Math.min(
    samples.length,
    (loud[loud.length - 1] + 1) * WINDOW + Math.round(0.09 * SAMPLE_RATE)
  )
  const fadeIn = Math.round(0.02 * SAMPLE_RATE)
  const fadeOut = Math.round(0.08 * SAMPLE_RATE)
  const out = new Float32Array(end - start + Math.round(0.15 * SAMPLE_RATE))
  for (let i = 0; i < end - start; i++) {
    const inGain = i < fadeIn ? i / fadeIn : 1
    const fromEnd = end - start - 1 - i
    const outGain = fromEnd < fadeOut ? (fromEnd / fadeOut) ** 2 : 1
    out[i] = samples[start + i] * inGain * outGain
  }
  return out
}

const gatePauses = (samples) => {
  const db = envelope(samples)
  const open = db.map(() => true)
  let i = 0
  while (i < db.length) {
    if (db[i] > -33) {
      i++
      continue
    }
    let j = i
    while (j < db.length && db[j] <= -33) j++
    if (j - i >= 12) for (let k = i + 4; k < j - 2; k++) open[k] = false
    i = j
  }
  const floor = 10 ** (-25 / 20)
  const raw = open.map((isOpen) => (isOpen ? 1 : floor))
  const smooth = raw.map((_, w) => {
    const around = [-2, -1, 0, 1, 2].map((d) => raw[Math.min(raw.length - 1, Math.max(0, w + d))])
    return around.reduce((a, b) => a + b, 0) / around.length
  })
  return samples.map((sample, n) => {
    const position = n / WINDOW - 0.5
    const left = Math.max(0, Math.min(smooth.length - 1, Math.floor(position)))
    const right = Math.min(smooth.length - 1, left + 1)
    const t = Math.min(1, Math.max(0, position - left))
    return sample * (smooth[left] * (1 - t) + smooth[right] * t)
  })
}

const writeWav = (file, samples) => {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2)
  )
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  fs.writeFileSync(file, Buffer.concat([header, data]))
}

fs.mkdirSync(VOICE_DIR, { recursive: true })
const durations = {}
for (let index = 0; index < lines.length; index++) {
  const { key } = lines[index]
  const mp3 = path.join(VOICE_DIR, `${key}.mp3`)
  if (!REPROCESS) fs.writeFileSync(mp3, await speak(index))
  const cleaned = gatePauses(trimBreaths(decode(mp3)))
  writeWav(path.join(VOICE_DIR, `${key}.wav`), cleaned)
  durations[key] = cleaned.length / SAMPLE_RATE
  console.log(`${key.padEnd(11)} ${durations[key].toFixed(1)}s`)
}
fs.writeFileSync(path.join(VOICE_DIR, 'durations.json'), JSON.stringify(durations, null, 2))
