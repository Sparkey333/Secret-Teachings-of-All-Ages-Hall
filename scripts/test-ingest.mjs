#!/usr/bin/env node
/**
 * End-to-end test of the seed pipeline: generate a structurally faithful PDF,
 * run the real ingestion script over it, and assert the corpus that comes out.
 * Writes to a throwaway directory so an existing data/corpus/ is never touched.
 *
 *   npm run test:ingest
 */

import { spawn } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeFixturePdf } from './make-fixture-pdf.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const problems = []
let checks = 0
function ok(label, condition, detail = '') {
  checks++
  if (condition) console.log(`  ✓ ${label}`)
  else {
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
    problems.push(label)
  }
}

function run(cmd, args, env) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env } })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => resolve({ code, out }))
  })
}

console.log('\nIngest pipeline test\n')

const work = await mkdtemp(path.join(tmpdir(), 'codex-ingest-'))
const pdfPath = path.join(work, 'fixture.pdf')
const outDir = path.join(work, 'corpus')

try {
  const info = await makeFixturePdf(pdfPath)
  ok('fixture PDF generated', info.pages > 40, `${info.pages} pages`)

  const res = await run('node', ['scripts/ingest-pdf.mjs', pdfPath], { CODEX_CORPUS_OUT: outDir })
  ok('ingest exits cleanly', res.code === 0, res.out.trim().split('\n').slice(-2).join(' '))

  const codex = JSON.parse(await readFile(path.join(ROOT, 'data', 'codex.json'), 'utf8'))
  const index = JSON.parse(await readFile(path.join(outDir, 'index.json'), 'utf8'))

  ok('every chapter heading located', index.matched === codex.chapters.length,
    `${index.matched}/${codex.chapters.length}`)

  const files = (await readdir(outDir)).filter((f) => f !== 'index.json')
  ok('one file written per chapter', files.length === codex.chapters.length, `${files.length} files`)

  // Spot-check a chapter in the middle of the book.
  const sample = JSON.parse(await readFile(path.join(outDir, 'ch26-tree-of-sephiroth.json'), 'utf8'))
  ok('paragraph boundaries recovered from indentation', sample.paragraphs.length === 4,
    `${sample.paragraphs.length} paragraphs`)
  ok('chapter text is non-trivial', sample.words > 100, `${sample.words} words`)
  ok('page range recorded', sample.startPage > 0 && sample.endPage >= sample.startPage)
  ok('no heading bleed into the body', !sample.paragraphs[0].startsWith('Qabbalistic Keys'))
  ok('running page numbers stripped', !sample.paragraphs.some((p) => /^\d{1,3}$/.test(p.trim())))

  // Every chapter should have found some text, not just the sampled one.
  let empty = 0
  for (const f of files) {
    const doc = JSON.parse(await readFile(path.join(outDir, f), 'utf8'))
    if (!doc.paragraphs.length) empty++
  }
  ok('no chapter came out empty', empty === 0, `${empty} empty`)
} finally {
  await rm(work, { recursive: true, force: true })
}

console.log(`\n${checks - problems.length}/${checks} checks passed`)
if (problems.length) {
  console.error(`\nfailures:\n${problems.map((p) => `  - ${p}`).join('\n')}\n`)
  process.exit(1)
}
console.log('')
