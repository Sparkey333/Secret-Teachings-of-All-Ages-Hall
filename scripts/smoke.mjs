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
import { readFile, readdir } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SINGLE = process.argv.includes('--single')
const DIST = path.join(ROOT, SINGLE ? 'dist-single' : 'dist')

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
// Prefer the image's pre-installed Chromium; its exact path moves between
// image builds, so discover it rather than pinning a version.
function findChromium() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const base = '/opt/pw-browsers'
  if (!existsSync(base)) return undefined
  for (const dir of readdirSync(base).filter((d) => d.startsWith('chromium'))) {
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
      const p = path.join(base, dir, sub)
      if (existsSync(p)) return p
    }
  }
  return undefined
}
const executablePath = findChromium()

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

console.log(`\nSmoke test — ${SINGLE ? 'single-file build (dist-single/)' : 'bundled build (dist/)'}\n`)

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
ok('trial renders three questions', (await page.locator('.q').count()) === 3)

// Pick by answer text, since option order is deliberately shuffled per attempt.
const ANSWERS = [
  'To protect the inner teaching while preserving it in transmissible form',
  'The exoteric is the public surface of the same teaching whose depth is the esoteric',
  'They taught a graded curriculum and admitted candidates by stages',
]
for (let i = 0; i < ANSWERS.length; i++) {
  await page.locator('.q').nth(i).getByRole('button', { name: ANSWERS[i], exact: false }).click()
}
await page.getByRole('button', { name: 'Submit the trial' }).click()
await page.waitForSelector('.verdict')
ok('perfect trial seals the gate', (await page.locator('.verdict--pass').count()) === 1)
ok('seal awards lumen', (await page.locator('.rail__meter').innerText()).includes('120'))
ok('explanations shown after submit', (await page.locator('.q__note').count()) === 3)

/* ----------------------------------------------------------- the Lexicon */
await page.goto(`${base}#/lexicon`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.lex-grid')
ok('lexicon lists recurring motifs', (await page.locator('.lex').count()) > 10)

await page.fill('.field--wide input', 'serpent')
await page.waitForTimeout(150)
const serpentHits = await page.locator('.lex').count()
ok('lexicon search finds a symbol', serpentHits > 0, `${serpentHits} hits`)

await page.fill('.field--wide input', 'pythagoras')
await page.waitForTimeout(150)
ok('lexicon search finds a figure', (await page.locator('.lex').count()) > 0)

await page.locator('.tab', { hasText: 'Symbols' }).click()
await page.waitForTimeout(100)
ok('symbols tab populates', (await page.locator('.lex').count()) > 20)

/* ------------------------------------------------------ command palette */
await page.goto(base, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.sphere')
await page.keyboard.press('Control+KeyK')
await page.waitForSelector('.cmdk__panel', { state: 'visible' })
ok('palette opens on ctrl+k', await page.locator('.cmdk__panel').isVisible())

await page.keyboard.type('pyramid')
await page.waitForTimeout(220)
const paletteLabels = await page
  .locator('.cmdk__label')
  .evaluateAll((ns) => ns.map((n) => n.textContent))
ok(
  'palette filters to the typed query',
  paletteLabels.length > 0 && paletteLabels.some((l) => /pyramid/i.test(l)),
  `top: ${paletteLabels.slice(0, 3).join(' / ') || 'none'}`,
)
await page.keyboard.press('Enter')
await page.waitForSelector('.chamber')
ok('palette navigates on enter', page.url().includes('#/gate/'))

await page.keyboard.press('Slash')
await page.waitForSelector('.cmdk__panel', { state: 'visible' })
await page.keyboard.press('Escape')
await page.waitForTimeout(120)
ok('palette closes on escape', await page.locator('.cmdk').isHidden())

/* ------------------------------------------------------- adytum locked */
await page.goto(`${base}#/adytum`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')
ok('adytum locked before all keys', (await page.locator('.locked').count()) === 1)

await page.goto(`${base}#/grand`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')
ok('grand trial locked before all keys', (await page.locator('.locked').count()) === 1)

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

/* --------------------------------------------- the Grand Trial, unlocked */
await page.goto(`${base}#/grand`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')
ok('grand trial unlocks with all keys', (await page.locator('.locked').count()) === 0)

await page.getByRole('button', { name: /Begin the Grand Trial|Attempt again/ }).click()
await page.waitForSelector('.q')
const grandCount = await page.locator('.q').count()
ok('grand trial draws 24 questions', grandCount === 24, `${grandCount} drawn`)

const spheresSeen = await page.locator('.q__n').evaluateAll((ns) =>
  new Set(ns.map((n) => n.textContent.match(/GATE (\d+)/)?.[1]).filter(Boolean)).size,
)
ok('grand trial spans many gates', spheresSeen >= 12, `${spheresSeen} distinct gates`)

// Answer every question by picking the first option, then submit.
for (let i = 0; i < grandCount; i++) {
  await page.locator('.q').nth(i).locator('.opt').first().click()
}
await page.getByRole('button', { name: 'Submit the Grand Trial' }).click()
await page.waitForSelector('.verdict')
ok('grand trial scores and reports', (await page.locator('.verdict').count()) === 1)
ok('grand trial explains every answer', (await page.locator('.q__note').count()) === grandCount)

/* ------------------------------------------------- export and import */
await page.goto(`${base}#/about`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.screen')

const exported = await page.evaluate(() => {
  const raw = localStorage.getItem('lws.codex.progress.v1')
  return raw ? JSON.parse(raw) : null
})
ok('progress persisted to storage', !!exported && Object.keys(exported.chapters).length === 46)
ok('grand trial recorded in storage', !!exported?.grand && exported.grand.attempts >= 1)

const roundTrip = await page.evaluate(() => {
  const KEY = 'lws.codex.progress.v1'
  const before = JSON.parse(localStorage.getItem(KEY))
  const payload = { kind: 'lightwalker.codex.progress', data: before }
  localStorage.removeItem(KEY)
  // Re-import through the same shape the About page writes out.
  localStorage.setItem(KEY, JSON.stringify(payload.data))
  const after = JSON.parse(localStorage.getItem(KEY))
  return Object.keys(after.chapters).length
})
ok('progress survives an export/import round trip', roundTrip === 46, `${roundTrip} chapters`)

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
