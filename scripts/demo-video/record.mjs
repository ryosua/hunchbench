import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { HERE, OUT, VIDEO_DIR, WEB_URL, readJson, writeJson } from './config.mjs'

const id = process.argv[2] ?? readJson('idea.json').id
const BASE = `${WEB_URL}/ideas/${id}`
const dur = readJson('voice/durations.json')
const LANDING_URL = 'https://hunchbench.com/'
const VIEWPORT = { width: 1600, height: 900 }

const desktopBridge = ([origin, preview]) => {
  if (location.origin !== origin) return
  let connected = false
  const configPath = '/Users/you/Library/Application Support/Claude/claude_desktop_config.json'
  window.hunchbench = {
    claudeDesktop: {
      status: async () => ({
        configPath,
        claudeInstalled: true,
        connected,
        otherCommand: null,
        preview,
      }),
      connect: async () => {
        connected = true
        return { configPath, backupPath: `${configPath}.bak` }
      },
    },
    database: { backUp: async () => null, restore: async () => false },
  }
}

const claudePreview = JSON.stringify(
  {
    mcpServers: {
      hunchbench: {
        command: '/Applications/Hunchbench.app/Contents/MacOS/Hunchbench',
        args: ['/Applications/Hunchbench.app/Contents/Resources/server/mcp.js'],
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          HUNCHBENCH_DB: '/Users/you/Library/Application Support/Hunchbench/hunchbench.db',
        },
      },
    },
  },
  null,
  2
)

const captureLanding = async (browser) => {
  const dir = path.join(OUT, 'landing')
  fs.mkdirSync(dir, { recursive: true })
  const ctx = await browser.newContext({ viewport: VIEWPORT, colorScheme: 'dark' })
  await ctx.route(/^https:\/\/i\.ytimg\.com\/vi(_webp)?\//, (route) =>
    route.fulfill({ path: path.join(OUT, 'hunchbench-thumbnail.jpg'), contentType: 'image/jpeg' })
  )
  const page = await ctx.newPage()
  await page.goto(LANDING_URL, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const boxes = await Promise.all(
    (await page.getByRole('link', { name: /download/i }).all()).map((link) => link.boundingBox())
  )
  const button = boxes
    .filter((box) => box && box.y >= 0 && box.y + box.height <= VIEWPORT.height)
    .sort((a, b) => b.width * b.height - a.width * a.height)[0]
  const shot = path.join(dir, 'landing.png')
  await page.screenshot({ path: shot })
  await ctx.close()
  const font = path.resolve(
    HERE,
    '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2'
  )
  const html = path.join(dir, 'landing.html')
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face{font-family:'Figtree Variable';src:url('file://${font}') format('woff2');font-weight:100 900}
      html,body{margin:0;background:#121211;overflow:hidden}
      img{display:block;width:${VIEWPORT.width}px;height:${VIEWPORT.height}px}
      #download{position:fixed;left:${button.x}px;top:${button.y}px;width:${button.width}px;height:${button.height}px}
    </style></head><body><img src="file://${shot}" alt=""><div id="download"></div></body></html>`
  )
  return `file://${html}`
}

const overlay = () => {
  const install = () => {
    if (document.getElementById('demo-ov')) return
    const st = document.createElement('style')
    st.textContent = `
      #demo-cursor{position:fixed;z-index:2147483646;width:22px;height:22px;margin:-4px 0 0 -4px;pointer-events:none;transition:transform .12s}
      #demo-cursor.down{transform:scale(.8)}
      #demo-cap{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);opacity:0;z-index:2147483646;pointer-events:none;
        background:rgba(17,17,32,.88);color:#fff;font:600 20px/1.3 Figtree Variable,system-ui;padding:12px 22px;border-radius:14px;
        box-shadow:0 10px 30px rgba(0,0,0,.25);transition:all .45s cubic-bezier(.2,.8,.2,1);white-space:nowrap;display:flex;gap:12px;align-items:center}
      #demo-cap.show{opacity:1;transform:translate(-50%,0)}
      #demo-cap b{background:#6c5ce7;border-radius:8px;padding:2px 10px;font-weight:700}
      #demo-title{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
        background:radial-gradient(circle at 50% 40%,#2d2a6e,#121226 70%);color:#fff;font-family:Figtree Variable,system-ui;opacity:0;pointer-events:none;transition:opacity .7s}
      #demo-title.show{opacity:1}
      #demo-title h1{font-size:76px;margin:0;letter-spacing:-.03em;display:flex;align-items:center;gap:22px}
      #demo-title p{font-size:28px;margin:0;opacity:.85;font-weight:500}
      #demo-ring{position:fixed;z-index:2147483644;border:3px solid #6c5ce7;border-radius:12px;pointer-events:none;opacity:0;transition:all .4s;box-shadow:0 0 0 9999px rgba(10,10,30,.0)}
      #demo-ring.show{opacity:1}
      #demo-credit{position:fixed;right:24px;bottom:24px;z-index:2147483645;pointer-events:none;max-width:380px;
        background:rgba(30,30,28,.97);color:#eeece6;border:1px solid rgba(255,255,255,.1);border-left:4px solid #a5a0ff;border-radius:12px;
        padding:12px 16px;font:500 15px/1.4 Figtree Variable,system-ui;box-shadow:0 12px 32px rgba(0,0,0,.45);
        opacity:0;transform:translateY(16px);transition:all .5s cubic-bezier(.2,.8,.2,1)}
      #demo-credit.show{opacity:1;transform:none}
      #demo-credit small{display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a5a0ff;margin-bottom:3px}
      #demo-credit i{font-style:italic;font-weight:600}`
    document.head.appendChild(st)
    const ov = document.createElement('div')
    ov.id = 'demo-ov'
    ov.innerHTML = `<svg id="demo-cursor" viewBox="0 0 24 24" style="left:-50px;top:-50px"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <div id="demo-cap"></div><div id="demo-title"></div><div id="demo-ring"></div><div id="demo-credit"></div>`
    document.body.appendChild(ov)
    const c = ov.querySelector('#demo-cursor')
    window.addEventListener(
      'mousemove',
      (e) => {
        c.style.left = e.clientX + 'px'
        c.style.top = e.clientY + 'px'
      },
      true
    )
    window.addEventListener('mousedown', () => c.classList.add('down'), true)
    window.addEventListener('mouseup', () => c.classList.remove('down'), true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install)
  else install()
  window.demoCap = (tag, text) => {
    const el = document.getElementById('demo-cap')
    if (!text) {
      el.classList.remove('show')
      return
    }
    el.innerHTML = `<b>${tag}</b>${text}`
    el.classList.add('show')
    clearTimeout(window.__capT)
    window.__capT = setTimeout(() => el.classList.remove('show'), 4500)
  }
  window.demoCredit = (html, ms = 6000) => {
    const el = document.getElementById('demo-credit')
    el.innerHTML = `<small>Credit</small>${html}`
    el.classList.add('show')
    clearTimeout(window.__crT)
    window.__crT = setTimeout(() => el.classList.remove('show'), ms)
  }
  window.demoTitle = (html) => {
    const el = document.getElementById('demo-title')
    if (!html) {
      el.classList.remove('show')
      return
    }
    el.innerHTML = html
    el.classList.add('show')
  }
  window.demoRing = (sel, pad = 6) => {
    const r = document.getElementById('demo-ring')
    const t = sel && document.querySelector(sel)
    if (!t) {
      r.classList.remove('show')
      return
    }
    const b = t.getBoundingClientRect()
    Object.assign(r.style, {
      left: b.left - pad + 'px',
      top: b.top - pad + 'px',
      width: b.width + pad * 2 + 'px',
      height: b.height + pad * 2 + 'px',
    })
    r.classList.add('show')
  }
  window.demoScroll = (y, ms) =>
    new Promise((res) => {
      const el = document.scrollingElement
      const s = el.scrollTop,
        d = y - s,
        t0 = performance.now()
      const f = (t) => {
        const p = Math.min(1, (t - t0) / ms)
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
        el.scrollTop = s + d * e
        if (p < 1) requestAnimationFrame(f)
        else res()
      }
      requestAnimationFrame(f)
    })
}

fs.rmSync(VIDEO_DIR, { recursive: true, force: true })
const browser = await chromium.launch()
const landing = await captureLanding(browser)
const ctx = await browser.newContext({
  viewport: VIEWPORT,
  colorScheme: 'dark',
  recordVideo: { dir: VIDEO_DIR, size: VIEWPORT },
})
await ctx.addInitScript(overlay)
await ctx.addInitScript(desktopBridge, [new URL(WEB_URL).origin, claudePreview])
const page = await ctx.newPage()
const t0 = Date.now()
const marks = []
const wait = (ms) => page.waitForTimeout(ms)
const moveTo = (x, y, steps = 28) => page.mouse.move(x, y, { steps })
const moveToEl = async (loc, steps = 28) => {
  await loc.scrollIntoViewIfNeeded()
  const b = await loc.boundingBox()
  await moveTo(b.x + b.width / 2, b.y + b.height / 2, steps)
  return b
}
const click = async (loc) => {
  await moveToEl(loc)
  await wait(180)
  await page.mouse.down()
  await wait(90)
  await page.mouse.up()
}
const credit = (html, ms) => page.evaluate(([h, m]) => window.demoCredit(h, m), [html, ms])
const cap = (tag, text) => page.evaluate(([a, b]) => window.demoCap(a, b), [tag, text])
const scene = async (key, minPad, fn) => {
  const start = Date.now()
  marks.push({ key, at: (start - t0) / 1000 })
  await fn()
  const target = (dur[key] + minPad) * 1000
  const left = target - (Date.now() - start)
  if (left > 0) await wait(left)
  console.log(key, ((Date.now() - start) / 1000).toFixed(1), 's')
}

await page.goto(BASE)
await wait(2500)
await page.evaluate(() =>
  window.demoTitle(
    `<h1><svg width="84" height="84" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#6c5ce7"/><g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="8" width="18" height="16" rx="2.5"/><path d="M13 8v10M19 8v10M7 18h18M16 18v6"/></g></svg>Hunchbench</h1><p>Validate startup ideas with evidence, not hunches</p>`
  )
)
await moveTo(800, 450, 1)
await wait(900)

await scene('intro', 2.85, async () => {
  await wait(dur.intro * 1000 - 300)
  await page.evaluate(() => window.demoTitle(null))
})

await scene('ideas', 3.25, async () => {
  await cap('Ideas', 'One workspace per idea')
  await wait(900)
  await click(page.getByRole('combobox', { name: 'Active Idea' }))
  await wait(2200)
  await page.keyboard.press('Escape')
  await wait(500)
  await moveToEl(page.getByRole('tab', { name: '2-Hour Validation' }))
})

await scene('validation', 3.25, async () => {
  await cap('2-Hour Validation', 'The 5 PM framework, before you build')
  await click(page.getByRole('tab', { name: '2-Hour Validation' }))
  await wait(1200)
  await credit(
    '2-Hour Validation and the 5 PM framework come from <b>Rob Walling</b>, <i>Idea to Traction</i>',
    7000
  )
  await moveTo(1250, 500)
  const field = page.getByLabel(/How hard will it be to get to an MVP/)
  const y = await field.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 300)
  await page.evaluate(([y]) => window.demoScroll(y * 0.55, 2600), [y])
  await wait(600)
  await page.evaluate(([y]) => window.demoScroll(y, 2200), [y])
  await click(field)
  await page.keyboard.type(
    'Easy. GMs are reachable in local groups, and a clickable prototype shows the value.',
    { delay: 22 }
  )
  await wait(400)
  await click(page.getByRole('button', { name: 'Save Answers' }))
  await wait(900)
  await click(page.getByRole('button', { name: 'Add to Canvas' }))
  await wait(2200)
})

await scene('canvas', 2.85, async () => {
  await cap('Lean Canvas', 'Assumptions, colored by evidence')
  await click(page.getByRole('tab', { name: 'Canvas' }))
  await credit('The Lean Canvas was created by <b>Ash Maurya</b>', 6500)
  await wait(2600)
  const legend = page.getByText('Supporting Evidence').first()
  await moveToEl(legend)
  await wait(1600)
  const card = page.locator('div', { hasText: /^Finding cover for a shift/ }).last()
  await moveToEl(card)
  await wait(1200)
  await click(page.getByRole('button', { name: 'Assumption facts' }).first())
  await wait(5200)
  await page.keyboard.press('Escape')
  await wait(700)
  const km = page.getByText('New sign-ups · last 28 days').first()
  await moveToEl(km)
  await wait(1500)
})

await scene('cards', 2.85, async () => {
  await cap('Test Cards', 'Hypothesis · method · success criteria')
  await click(page.getByRole('tab', { name: 'Test Cards' }))
  await credit(
    'Test Cards follow the validated learning method from <i>The Lean Startup</i> by <b>Eric Ries</b>',
    7000
  )
  await wait(1800)
  await click(page.getByRole('button', { name: 'Expand test card' }).first())
  await wait(2600)
  await click(page.getByRole('button', { name: 'Collapse test card' }).first())
  await wait(500)
  const handle = page.getByRole('button', { name: /reorder|drag/i }).first()
  const target = page.getByText('Testing', { exact: true }).first()
  try {
    const hb = await moveToEl(handle)
    await wait(300)
    const tb = await target.boundingBox()
    await page.mouse.down()
    await wait(150)
    await moveTo(hb.x + 30, hb.y + 10, 8)
    await moveTo(tb.x + 120, tb.y + 420, 45)
    await wait(300)
    await page.mouse.up()
    await wait(1200)
  } catch (e) {
    console.log('drag skipped', e.message)
  }
})

await scene('evidence', 3.05, async () => {
  await cap('Evidence', 'Live numbers checked against your criteria')
  await click(page.getByRole('button', { name: /^Evidence \(1\).*validate/ }).first())
  await wait(dur.evidence * 1000 - 1500)
  await page.keyboard.press('Escape')
  await wait(600)
})

await scene('dashboard', 3.05, async () => {
  await cap('Dashboard', 'Key metrics, active tests and analytics')
  await click(page.getByRole('tab', { name: 'Dashboard' }))
  await wait(3200)
  await moveTo(1200, 520)
  await page.evaluate(() => window.demoScroll(480, 3000))
  await wait(1800)
  await page.evaluate(() => window.demoScroll(1000, 3000))
  await wait(1000)
})

await scene('claude', 2.85, async () => {
  await cap('Use with Claude', 'Connect Claude Desktop in one click')
  await page.evaluate(() => window.demoScroll(0, 900))
  await click(page.getByRole('button', { name: 'Use with Claude' }))
  await wait(2200)
  await click(page.getByRole('button', { name: 'Connect to Claude Desktop' }))
  await wait(dur.claude * 1000 - 5000)
})

await scene('download', 2.85, async () => {
  await page.goto(landing)
  await moveTo(800, 450, 1)
  await cap('hunchbench.com', 'Free for macOS, Windows and Linux')
  await wait(1600)
  await moveToEl(page.locator('#download'), 40)
  await page.evaluate(() => window.demoRing('#download', 8))
  await wait(dur.download * 1000 - 2400)
})

await scene('outro', 3.85, async () => {
  await cap(null, null)
  await page.evaluate(() => window.demoRing(null))
  await page.evaluate(() =>
    window.demoTitle(
      `<h1><svg width="84" height="84" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#6c5ce7"/><g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="8" width="18" height="16" rx="2.5"/><path d="M13 8v10M19 8v10M7 18h18M16 18v6"/></g></svg>Hunchbench</h1><p>Stop guessing. Put your hunches on the bench.</p>`
    )
  )
})

const total = (Date.now() - t0) / 1000
const vpath = await page.video().path()
await ctx.close()
await browser.close()
writeJson('recording.json', { video: vpath, marks, total })
console.log('total', total.toFixed(1), vpath)
