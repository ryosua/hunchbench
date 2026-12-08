import path from 'node:path'
import { spawnSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { OUT, VOICE_DIR, readJson } from './config.mjs'

const { video, marks, total } = readJson('recording.json')
const trim = marks[0].at - 0.05
const end = total - trim
const output = path.join(OUT, 'hunchbench-demo.mp4')

const inputs = ['-ss', trim.toFixed(3), '-i', video]
const voices = marks.map((mark, index) => {
  inputs.push('-i', path.join(VOICE_DIR, `${mark.key}.wav`))
  const delay = Math.round((mark.at - trim + 0.4) * 1000)
  return `[${index + 1}:a]aresample=48000,adelay=${delay}|${delay},apad[a${index + 1}]`
})
const labels = marks.map((_, index) => `[a${index + 1}]`).join('')
const filter = [
  ...voices,
  `${labels}amix=inputs=${marks.length}:normalize=0,atrim=0:${end.toFixed(2)},afade=t=out:st=${(end - 1.2).toFixed(2)}:d=1.2[aout]`,
  `[0:v]trim=0:${end.toFixed(2)},setpts=PTS-STARTPTS,scale=1920:1080:flags=lanczos,fps=30,fade=t=in:st=0:d=0.4,fade=t=out:st=${(end - 0.8).toFixed(2)}:d=0.8,format=yuv420p[vout]`,
].join(';')

const result = spawnSync(
  ffmpeg,
  [
    '-y',
    '-loglevel',
    'error',
    ...inputs,
    '-filter_complex',
    filter,
    '-map',
    '[vout]',
    '-map',
    '[aout]',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '20',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    output,
  ],
  { stdio: 'inherit' }
)
if (result.status !== 0) process.exit(result.status ?? 1)
console.log(`${output} (${end.toFixed(1)}s)`)
