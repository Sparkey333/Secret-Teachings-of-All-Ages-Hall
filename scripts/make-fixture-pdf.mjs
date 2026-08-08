#!/usr/bin/env node
/**
 * Build a synthetic stand-in for the seed PDF.
 *
 * The real book is a large copyrighted-era scan we do not commit, so the
 * ingestion pipeline is exercised against a generated PDF that reproduces the
 * structural features the parser depends on: the 46 canonical chapter headings
 * in order, indented paragraph openings, running page numbers, and page breaks
 * before each heading.
 *
 *   node scripts/make-fixture-pdf.mjs [outPath]
 */

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const escape = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

function wrap(text, width) {
  const out = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if ((line + ' ' + word).trim().length > width) {
      out.push(line.trim())
      line = word
    } else line += ' ' + word
  }
  if (line.trim()) out.push(line.trim())
  return out
}

export async function makeFixturePdf(outPath) {
  const codex = JSON.parse(await readFile(path.join(ROOT, 'data', 'codex.json'), 'utf8'))

  const lines = [{ t: 'Preface', size: 15 }]
  for (const l of wrap('Front matter belonging to no chapter body.', 88)) {
    lines.push({ t: l, size: 10 })
  }

  for (const c of codex.chapters) {
    lines.push({ t: c.title, size: 15, head: true })
    for (let i = 0; i < 4; i++) {
      const para =
        `Chapter ${c.n} paragraph ${i + 1}. ${c.synopsis} ` +
        `This padding sentence carries the paragraph past the reflow threshold ` +
        `the ingestion script uses when regrouping extracted lines.`
      wrap(para, 88).forEach((l, k) => lines.push({ t: l, size: 10, indent: k === 0 ? 18 : 0 }))
    }
  }

  // Paginate; a heading always begins a fresh page, as in the printed book.
  const PER_PAGE = 44
  const pages = []
  let current = []
  for (const line of lines) {
    if (line.head && current.length) {
      pages.push(current)
      current = []
    }
    current.push(line)
    if (current.length >= PER_PAGE) {
      pages.push(current)
      current = []
    }
  }
  if (current.length) pages.push(current)

  /* ------------------------------------------------------- PDF assembly */
  const objects = []
  const add = (body) => objects.push(body)

  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const fontId = 1

  const contentIds = []
  const pageIds = []
  pages.forEach((page, pageIndex) => {
    let y = 780
    let stream = ''
    for (const line of page) {
      if (line.t) {
        stream += `BT /F1 ${line.size} Tf ${60 + (line.indent ?? 0)} ${y} Td (${escape(line.t)}) Tj ET\n`
      }
      y -= line.size + 6
    }
    stream += `BT /F1 8 Tf 300 40 Td (${pageIndex + 1}) Tj ET\n`
    add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`)
    contentIds.push(objects.length)
    add('PLACEHOLDER')
    pageIds.push(objects.length)
  })

  add('PLACEHOLDER')
  const pagesId = objects.length
  pageIds.forEach((pid, i) => {
    objects[pid - 1] =
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] ` +
      `/Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`
  })
  objects[pagesId - 1] =
    `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] >>`

  add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)
  const catalogId = objects.length

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'))
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(pdf, 'latin1')
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  await writeFile(outPath, Buffer.from(pdf, 'latin1'))
  return { pages: pages.length, chapters: codex.chapters.length }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] ?? path.join(ROOT, 'source', 'fixture-secret-teachings.pdf')
  const info = await makeFixturePdf(out)
  console.log(`wrote ${path.relative(ROOT, out)} — ${info.pages} pages, ${info.chapters} chapters`)
}
