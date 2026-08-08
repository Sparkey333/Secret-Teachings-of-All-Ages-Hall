#!/usr/bin/env node
/** Structural checks on data/codex.json. Run with `npm run verify`. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const codex = JSON.parse(await readFile(path.join(ROOT, 'data', 'codex.json'), 'utf8'))

const errors = []
const warn = []
const { chapters, spheres, work } = codex

if (chapters.length !== work.chapterCount) {
  errors.push(`chapterCount says ${work.chapterCount} but found ${chapters.length}`)
}

const ids = new Set()
const sphereIds = new Set(spheres.map((s) => s.id))
const archetypes = new Set()

chapters.forEach((c, i) => {
  const at = `ch${c.n}`
  if (c.n !== i + 1) errors.push(`${at}: out of sequence at index ${i}`)
  if (ids.has(c.id)) errors.push(`${at}: duplicate id ${c.id}`)
  ids.add(c.id)
  if (!sphereIds.has(c.sphere)) errors.push(`${at}: unknown sphere "${c.sphere}"`)
  for (const f of ['title', 'short', 'synopsis', 'plate']) {
    if (!c[f] || typeof c[f] !== 'string') errors.push(`${at}: missing ${f}`)
  }
  if (!Array.isArray(c.concepts) || c.concepts.length < 3) errors.push(`${at}: needs >=3 concepts`)
  if (!Array.isArray(c.symbols) || c.symbols.length < 3) errors.push(`${at}: needs >=3 symbols`)
  if (!Array.isArray(c.figures) || !c.figures.length) errors.push(`${at}: needs figures`)
  if (!c.visual?.archetype) errors.push(`${at}: missing visual.archetype`)
  else archetypes.add(c.visual.archetype)
  if (!Number.isFinite(c.minutes)) errors.push(`${at}: missing minutes`)

  if (!Array.isArray(c.trial) || c.trial.length < 2) errors.push(`${at}: needs >=2 trial questions`)
  else
    c.trial.forEach((q, qi) => {
      const qa = `${at}.q${qi + 1}`
      if (!q.q) errors.push(`${qa}: missing prompt`)
      if (!Array.isArray(q.a) || q.a.length !== 4) errors.push(`${qa}: needs exactly 4 options`)
      if (!Number.isInteger(q.c) || q.c < 0 || q.c > 3) errors.push(`${qa}: bad answer index`)
      if (new Set(q.a).size !== (q.a?.length ?? 0)) errors.push(`${qa}: duplicate options`)
      if (!q.note) warn.push(`${qa}: no explanation note`)
    })

  // Non-ASCII is expected in symbol glyphs, but prose should stay Latin-1 clean.
  const prose = [c.title, c.short, c.synopsis, c.plate, ...c.concepts].join(' ')
  const bad = prose.match(/[^\x00-\xFF‐-‟…′″]/g)
  if (bad) errors.push(`${at}: non-Latin characters in prose: ${[...new Set(bad)].join('')}`)
})

// Sphere ranges must tile the chapter list exactly once.
const covered = new Array(chapters.length + 1).fill(0)
for (const s of spheres) {
  const [a, b] = s.range
  if (a > b) errors.push(`sphere ${s.id}: inverted range`)
  for (let n = a; n <= b; n++) {
    if (n < 1 || n > chapters.length) errors.push(`sphere ${s.id}: range out of bounds at ${n}`)
    else covered[n]++
  }
  const inSphere = chapters.filter((c) => c.sphere === s.id).map((c) => c.n)
  if (inSphere.length && (inSphere[0] !== a || inSphere.at(-1) !== b)) {
    errors.push(`sphere ${s.id}: range ${a}-${b} disagrees with members ${inSphere[0]}-${inSphere.at(-1)}`)
  }
  if (!s.key) errors.push(`sphere ${s.id}: missing key name`)
}
for (let n = 1; n <= chapters.length; n++) {
  if (covered[n] !== 1) errors.push(`chapter ${n} covered by ${covered[n]} spheres`)
}

const totalQ = chapters.reduce((a, c) => a + c.trial.length, 0)
const totalMin = chapters.reduce((a, c) => a + c.minutes, 0)

console.log(`\ncodex.json`)
console.log(`  chapters   ${chapters.length}`)
console.log(`  spheres    ${spheres.length}`)
console.log(`  archetypes ${archetypes.size}  (${[...archetypes].sort().join(', ')})`)
console.log(`  questions  ${totalQ}`)
console.log(`  reading    ${Math.round(totalMin / 60)}h ${totalMin % 60}m`)
if (warn.length) console.log(`\n  ${warn.length} warning(s)`)
if (errors.length) {
  console.error(`\n${errors.length} error(s):`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log(`\nall checks passed\n`)
