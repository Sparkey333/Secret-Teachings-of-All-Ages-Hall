#!/usr/bin/env node
/**
 * Ingest the seed PDF into per-chapter JSON.
 *
 *   npm run ingest [-- path/to/file.pdf]
 *
 * Reads the Hall PDF, extracts text page by page, locates the 46 canonical
 * chapter headings declared in data/codex.json, and slices the corpus on those
 * boundaries. Output lands in data/corpus/ as one file per chapter plus an
 * index.json manifest that the reader consumes at runtime.
 *
 * The matcher is deliberately fuzzy: OCR'd and re-typeset editions of this book
 * vary in casing, hyphenation, ligatures and running headers, so headings are
 * normalized aggressively before comparison and each chapter is anchored at its
 * *first* plausible occurrence at or after the previous chapter's anchor.
 */

import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_DIR = path.join(ROOT, 'source')
// CODEX_CORPUS_OUT lets the ingest test write somewhere disposable instead of
// clobbering a corpus the user has already generated from the real book.
const OUT_DIR = process.env.CODEX_CORPUS_OUT
  ? path.resolve(ROOT, process.env.CODEX_CORPUS_OUT)
  : path.join(ROOT, 'data', 'corpus')

/** Collapse a heading to a comparable skeleton. */
function normalize(s) {
  return s
    .normalize('NFKD')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―]/g, '-')
    .toLowerCase()
    .replace(/\(part\s+(one|two|1|2|i|ii)\)/g, (_, n) =>
      /one|1|^i$/.test(n) ? 'part1' : 'part2',
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Distinctive leading words of a heading, for a looser second-pass match. */
function stem(norm, words = 6) {
  return norm.split(' ').slice(0, words).join(' ')
}

async function resolveSourcePdf(explicit) {
  if (explicit) {
    const p = path.isAbsolute(explicit) ? explicit : path.join(ROOT, explicit)
    if (!existsSync(p)) throw new Error(`No PDF at ${p}`)
    return p
  }
  if (!existsSync(SOURCE_DIR)) throw new Error(`Missing ${SOURCE_DIR}`)
  const pdfs = (await readdir(SOURCE_DIR)).filter((f) => f.toLowerCase().endsWith('.pdf')).sort()
  if (!pdfs.length) {
    throw new Error(
      `No PDF found in source/.\n\n` +
        `  Drop the book in as:  source/secret-teachings-of-all-ages.pdf\n` +
        `  Then re-run:          npm run ingest\n`,
    )
  }
  return path.join(SOURCE_DIR, pdfs[0])
}

async function extractPages(pdfPath) {
  // pdfjs ships an ESM legacy build that runs headless under Node.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const data = new Uint8Array(await readFile(pdfPath))
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: true,
    isEvalSupported: false,
    standardFontDataUrl: path.join(
      path.dirname(require.resolve('pdfjs-dist/package.json')),
      'standard_fonts/',
    ),
  }).promise

  const pages = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()

    // Rebuild lines from positioned glyph runs: pdf.js emits items in reading
    // order but without newlines, so group by y and join by x.
    const rows = new Map()
    for (const item of content.items) {
      if (typeof item.str !== 'string' || !item.str.trim()) continue
      const y = Math.round(item.transform[5] / 2) * 2
      if (!rows.has(y)) rows.set(y, [])
      rows.get(y).push({ x: item.transform[4], s: item.str })
    }
    // Keep the left edge and baseline of each line: indentation and vertical
    // gaps are how paragraph boundaries survive into a flat text stream.
    const lines = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([y, run]) => {
        const sorted = run.sort((a, b) => a.x - b.x)
        return {
          text: sorted.map((r) => r.s).join(' ').replace(/\s+/g, ' ').trim(),
          x: sorted[0].x,
          y,
        }
      })
      .filter((l) => l.text)

    pages.push({ page: i, lines })
    page.cleanup()
    if (i % 50 === 0) process.stdout.write(`  …${i}/${doc.numPages} pages\n`)
  }
  await doc.destroy()
  return pages
}

/** Flatten pages into an addressable line stream. */
function toLineStream(pages) {
  const lines = []
  for (const p of pages) {
    p.lines.forEach((l, i) => {
      lines.push({
        text: l.text,
        x: l.x,
        y: l.y,
        page: p.page,
        first: i === 0,
        norm: normalize(l.text),
      })
    })
  }
  return lines
}

/** The most common value in a list, to within `bucket`. */
function mode(values, bucket = 1) {
  const counts = new Map()
  for (const v of values) {
    const k = Math.round(v / bucket) * bucket
    counts.set(k, (counts.get(k) || 0) + 1)
  }
  let best = null
  let n = -1
  for (const [k, c] of counts) if (c > n) { n = c; best = k }
  return best
}

/**
 * Find each chapter's start line. Chapters must appear in order, so the search
 * for chapter N begins after the anchor for chapter N-1. Exact-skeleton matches
 * win; a prefix-stem match is the fallback.
 */
function anchorChapters(lines, chapters) {
  const anchors = []
  let cursor = 0

  for (const ch of chapters) {
    const target = normalize(ch.title)
    const targetStem = stem(target)
    let hit = -1

    for (let i = cursor; i < lines.length; i++) {
      if (lines[i].norm === target) { hit = i; break }
    }
    if (hit === -1) {
      for (let i = cursor; i < lines.length; i++) {
        const n = lines[i].norm
        if (n.length > 8 && (n.startsWith(targetStem) || target.startsWith(n)) && n.split(' ').length >= 3) {
          hit = i
          break
        }
      }
    }
    if (hit === -1) {
      for (let i = cursor; i < lines.length; i++) {
        if (lines[i].norm.includes(targetStem) && targetStem.length > 12) { hit = i; break }
      }
    }

    anchors.push({ chapter: ch, line: hit })
    if (hit !== -1) cursor = hit + 1
  }
  return anchors
}

/** Strip repeated running headers/footers and bare page numbers from a slice. */
function cleanBody(slice) {
  const freq = new Map()
  for (const l of slice) freq.set(l.norm, (freq.get(l.norm) || 0) + 1)
  const noisy = new Set(
    [...freq.entries()].filter(([n, c]) => c > 3 && n.split(' ').length <= 8).map(([n]) => n),
  )
  return slice.filter((l) => !/^\d{1,4}$/.test(l.text.trim()) && !noisy.has(l.norm))
}

/**
 * Rebuild paragraphs from laid-out lines.
 *
 * Three signals, in order of reliability:
 *   1. Indentation — a line starting measurably right of the body margin.
 *   2. Vertical gap — leading noticeably larger than the body's usual leading.
 *   3. A short line followed by a sentence end, which ends a paragraph.
 * When a document offers none of these (some OCR output), the length-and-
 * sentence-end fallback keeps paragraphs from growing without bound.
 */
function paragraphize(lines) {
  if (!lines.length) return []

  const margin = mode(lines.map((l) => l.x), 2)
  const gaps = []
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].page === lines[i - 1].page) gaps.push(lines[i - 1].y - lines[i].y)
  }
  const leading = mode(gaps.filter((g) => g > 0), 1) || 12
  const rightEdge = Math.max(...lines.map((l) => l.x + l.text.length))

  const paras = []
  let buf = []
  const flush = () => {
    if (!buf.length) return
    // Repair words split across a line break before joining.
    const joined = buf
      .reduce((acc, s) => (/[‐-―-]$/.test(acc) ? acc.slice(0, -1) + s : acc ? `${acc} ${s}` : s), '')
      .replace(/\s+/g, ' ')
      .trim()
    if (joined.length > 40) paras.push(joined)
    buf = []
  }

  lines.forEach((line, i) => {
    const prev = lines[i - 1]
    let breakBefore = false

    if (prev) {
      const indented = line.x > margin + 4
      const samePage = line.page === prev.page
      const gap = samePage ? prev.y - line.y : 0
      const wideGap = samePage && gap > leading * 1.55
      // A markedly short previous line that closes a sentence also ends one.
      const shortPrev =
        /[.!?]["'’”)\]]?$/.test(prev.text) &&
        prev.x + prev.text.length < rightEdge * 0.82

      breakBefore = indented || wideGap || (shortPrev && buf.join(' ').length > 120)
    }

    if (breakBefore) flush()
    buf.push(line.text)

    // Fallback for layouts with no usable signal at all.
    if (buf.join(' ').length > 1400 && /[.!?]["'’”)\]]?$/.test(line.text)) flush()
  })
  flush()
  return paras
}

async function main() {
  const explicit = process.argv[2]
  const codex = JSON.parse(await readFile(path.join(ROOT, 'data', 'codex.json'), 'utf8'))
  const chapters = codex.chapters

  const pdfPath = await resolveSourcePdf(explicit)
  console.log(`\nSeed PDF: ${path.relative(ROOT, pdfPath)}`)
  console.log('Extracting text…')
  const pages = await extractPages(pdfPath)
  const lines = toLineStream(pages)
  console.log(`  ${pages.length} pages → ${lines.length} lines`)

  console.log('Locating chapter boundaries…')
  const anchors = anchorChapters(lines, chapters)
  const found = anchors.filter((a) => a.line !== -1)
  console.log(`  matched ${found.length}/${chapters.length} chapter headings`)

  await rm(OUT_DIR, { recursive: true, force: true })
  await mkdir(OUT_DIR, { recursive: true })

  const manifest = []
  for (let i = 0; i < anchors.length; i++) {
    const { chapter, line } = anchors[i]
    if (line === -1) {
      console.log(`  ! ch${chapter.n} not located: ${chapter.title}`)
      manifest.push({ id: chapter.id, n: chapter.n, matched: false, words: 0 })
      continue
    }
    // End at the next located anchor, else the end of the stream.
    let end = lines.length
    for (let j = i + 1; j < anchors.length; j++) {
      if (anchors[j].line !== -1) { end = anchors[j].line; break }
    }
    const slice = lines.slice(line + 1, end)
    const paragraphs = paragraphize(cleanBody(slice))
    const words = paragraphs.join(' ').split(/\s+/).filter(Boolean).length

    await writeFile(
      path.join(OUT_DIR, `${chapter.id}.json`),
      JSON.stringify(
        {
          id: chapter.id,
          n: chapter.n,
          title: chapter.title,
          startPage: lines[line].page,
          endPage: lines[Math.max(line, end - 1)].page,
          words,
          paragraphs,
        },
        null,
        1,
      ),
    )
    manifest.push({
      id: chapter.id,
      n: chapter.n,
      matched: true,
      words,
      startPage: lines[line].page,
    })
  }

  await writeFile(
    path.join(OUT_DIR, 'index.json'),
    JSON.stringify(
      {
        source: path.basename(pdfPath),
        pages: pages.length,
        generated: new Date().toISOString(),
        matched: found.length,
        total: chapters.length,
        chapters: manifest,
      },
      null,
      1,
    ),
  )

  const totalWords = manifest.reduce((a, m) => a + m.words, 0)
  console.log(`\nWrote ${manifest.filter((m) => m.matched).length} chapter files to data/corpus/`)
  console.log(`Total extracted: ${totalWords.toLocaleString()} words`)
  console.log('\nFull Text mode is now available in the dashboard reader.\n')
}

main().catch((err) => {
  console.error(`\ningest failed: ${err.message}\n`)
  process.exit(1)
})
