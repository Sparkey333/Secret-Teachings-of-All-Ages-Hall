#!/usr/bin/env node
/**
 * Headless smoke test.
 *
 * Serves dist/ and drives the real app in Chromium: boots the dashboard, walks
 * every one of the 46 chambers so every 3D archetype is actually constructed,
 * runs a full trial, and drives progression to the certificate. Any console
 * error or page exception fails the run.
 *
 *   node scripts/smoke.mjs
 */

import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml',
}

function serve() {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0])
    let file = path.join(DIST, url === '/' ? 'index.html' : url)
    if (!existsSync(file) || !file.startsWith(DIST)) file = path.join(DIST, 'index.html')
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  return new Promise((resolve) => server.listen(0, () => resolve(server)))
}

const problems = []
let checks = 0
function ok(label, condition, detail = '') {
  checks++
  if (condition) console.log(`  ✓ ${label}`)
  else {
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
    problems.push(label + (detail ? `: ${detail}` : ''))
  }
}

const server = await serve()
const base = `http://127.0.0.1:${server.address().port}`
// Prefer the image's pre-installed Chromium; fall back to Playwright's own.
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  '/opt/pw-browsers/chromium/chrome-linux/chrome',
].filter(Boolean)
const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p))

const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

const consoleErrors = []
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text())
})
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`))

console.log('\nSmoke test\n')

/* ------------------------------------------------------------- dashboard */
await page.goto(base, { waitUntil: 'networkidle' })
await page.waitForSelector('.sphere', { timeout: 15000 })

await page.waitForSelector('#boot', { state: 'hidden', timeout: 8000 }).catch(() => {})
ok('boot overlay clears', await page.locator('#boot').isHidden())
ok('canvas present', await page.locator('#stage').isVisible())
ok('eight spheres render', (await page.locator('.sphere').count()) === 8)
ok('forty-six gates render', (await page.locator('.gate').count()) === 46)

const webgl = await page.evaluate(() => {
  const c = document.getElementById('stage')
  return !!(c.getContext('webgl2') || c.getContext('webgl'))
})
ok('webgl context live', webgl)

/* ------------------------------------------ every chamber / archetype */
const gateIds = await page
  .locator('.gate')
  .evaluateAll((nodes) => nodes.map((n) => n.dataset.gate))
ok('every gate carries an id', gateIds.every(Boolean) && gateIds.length === 46)

let chamberFailures = 0
const seenArchetypes = new Set()
for (const id of gateIds) {
  try {
    await page.goto(`${base}#/gate/${id}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.chamber', { timeout: 8000 })
    const text = await page.locator('.panel').innerText()
    const m = text.match(/Archetype:\s*([a-z]+)/)
    if (m) seenArchetypes.add(m[1])
    // Let the scene run a few frames so update() actually executes.
    await page.waitForTimeout(60)
  } catch (err) {
    chamberFailures++
    console.log(`    ! ${id}: ${err.message.split('\n')[0]}`)
  }
}
ok('all 46 chambers open and render', chamberFailures === 0, `${chamberFailures} failed`)
ok('all 23 archetypes exercised', seenArchetypes.size === 23, `saw ${seenArchetypes.size}`)

/* ------------------------------------------------------------- the trial */
await page.goto(`${base}#/gate/ch01-ancient-mysteries-i`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.chamber')

await page.getByRole('button', { name: 'Mark attuned' }).click()
ok('attunement recorded', (await page.locator('.rail__meter').innerText()).includes('40'))

await page.getByRole('tab', { name: 'Trial' }).click()
await page.waitForSelector('.q')
ok('trial renders two questions', (await page.locator('.q').count()) === 2)

// Pick by answer text, since option order is deliberately shuffled per attempt.
const ANSWERS = [
  'To protect the inner teaching while preserving it in transmissible form',
  'The exoteric is the public surface of the same teaching whose depth is the esoteric',
]
for (let i = 0; i < ANSWERS.length; i++) {
  await page.locator('.q').nth(i).getByRole('button', { name: ANSWERS[i], exact: false }).click()
}
await page.getByRole('button', { name: 'Submit the trial' }).click()
await page.waitForSelector('.verdict')
ok('perfect trial seals the gate', (await page.locator('.verdict--pass').count()) === 1)
ok('seal awards lumen', (await page.locator('.rail__meter').innerText()).includes('120'))
ok('explanations shown after submit', (await page.locator('.q__note').count()) === 2)

/* ------------------------------------------------------- adytum locked */
await page.goto(`${base}#/adytum`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')
ok('adytum locked before all keys', (await page.locator('.locked').count()) === 1)

/* -------------------------------------- complete everything, unlock it */
// Seed storage with every gate complete, using the ids the app itself renders.
await page.evaluate((ids) => {
  const KEY = 'lws.codex.progress.v1'
  const data = JSON.parse(localStorage.getItem(KEY)) ?? {
    version: 1, holder: '', started: new Date().toISOString(), chapters: {}, seen: [],
  }
  const now = new Date().toISOString()
  for (const id of ids) {
    data.chapters[id] = { read: true, readAt: now, passed: true, passedAt: now, best: 2, attempts: 1 }
  }
  localStorage.setItem(KEY, JSON.stringify(data))
}, gateIds)

// A hash-only change is same-document, so reload to re-read storage.
await page.goto(`${base}#/adytum`)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.screen')
const unlocked = (await page.locator('.cert').count()) === 1
ok('adytum opens with every gate complete', unlocked)

if (unlocked) {
  await page.fill('.field input', 'Brandon Barkey')
  await page.waitForTimeout(120)
  const certText = await page.locator('.cert').innerText()
  ok('certificate carries the holder name', certText.includes('Brandon Barkey'))
  ok('certificate names the studio', certText.includes('LightWalker Studios'))
  ok('certificate carries a verification code', /LWS-[0-9A-Z]{7}-[0-9A-Z]{7}/.test(certText))
  ok('certificate shows eight keys', (await page.locator('.cert__key').count()) === 8)
}

/* ----------------------------------------------------------------- about */
await page.goto(`${base}#/about`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')
ok('about page renders', (await page.locator('h1.display').innerText()).length > 0)

/* ------------------------------------------------------------ responsive */
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(base, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.sphere')
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)
ok('no horizontal overflow at 390px', overflow <= 1, `${overflow}px`)

/* ------------------------------------------------------------------ done */
ok('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' | '))

await browser.close()
server.close()

console.log(`\n${checks - problems.length}/${checks} checks passed`)
if (problems.length) {
  console.error(`\nfailures:\n${problems.map((p) => `  - ${p}`).join('\n')}\n`)
  process.exit(1)
}
console.log('')
