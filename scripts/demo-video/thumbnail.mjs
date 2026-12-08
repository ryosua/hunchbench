import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import ffmpeg from 'ffmpeg-static'
import { HERE, OUT, WEB_URL, readJson } from './config.mjs'

const id = process.argv[2] ?? readJson('idea.json').id
const shots = path.join(OUT, 'thumbnail')
fs.mkdirSync(shots, { recursive: true })

const browser = await chromium.launch()
const app = await browser.newPage({ viewport: { width: 1600, height: 900 }, colorScheme: 'dark' })
for (const [name, route, ready] of [
  ['canvas', '', 'Waitlist sign-ups (last 28 days)'],
  ['dashboard', '/dashboard', 'On track to validate'],
]) {
  await app.goto(`${WEB_URL}/ideas/${id}${route}`)
  await app.getByText(ready).first().waitFor({ timeout: 90000 })
  await app.waitForLoadState('networkidle')
  await app.waitForTimeout(1500)
  await app.screenshot({ path: path.join(shots, `${name}.png`) })
}

const font = path.resolve(
  HERE,
  '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2'
)
const html = fs
  .readFileSync(path.join(HERE, 'thumbnail.html'), 'utf8')
  .replace('figtree.woff2', `file://${font}`)
  .replace('shot-canvas.png', `file://${path.join(shots, 'canvas.png')}`)
  .replace('shot-dash.png', `file://${path.join(shots, 'dashboard.png')}`)
const page = path.join(shots, 'thumbnail.html')
fs.writeFileSync(page, html)

const card = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 })
await card.goto(`file://${page}`)
await card.waitForTimeout(500)
const large = path.join(shots, 'thumbnail@2x.png')
await card.screenshot({ path: large })
await browser.close()

const output = path.join(OUT, 'hunchbench-thumbnail.jpg')
spawnSync(
  ffmpeg,
  [
    '-y',
    '-loglevel',
    'error',
    '-i',
    large,
    '-vf',
    'scale=1280:720:flags=lanczos',
    '-q:v',
    '2',
    output,
  ],
  { stdio: 'inherit' }
)
console.log(output)
