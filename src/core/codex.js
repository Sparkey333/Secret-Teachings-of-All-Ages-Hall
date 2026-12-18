/**
 * Codex data access.
 *
 * `codex.json` is the committed structural layer and always loads. The corpus
 * under `data/corpus/` is produced by `npm run ingest` from the seed PDF and is
 * optional — its absence simply keeps the reader in Synopsis mode.
 */

import raw from '../../data/codex.json'

export const codex = raw

const bySphere = new Map()
for (const s of codex.spheres) {
  bySphere.set(
    s.id,
    codex.chapters.filter((c) => c.sphere === s.id),
  )
}

export function sphereChapters(id) {
  return bySphere.get(id) ?? []
}

export function sphereOf(chapter) {
  return codex.spheres.find((s) => s.id === chapter.sphere)
}

export function chapterById(id) {
  return codex.chapters.find((c) => c.id === id) ?? null
}

export function chapterByN(n) {
  return codex.chapters.find((c) => c.n === n) ?? null
}

export function neighbours(chapter) {
  return {
    prev: chapterByN(chapter.n - 1),
    next: chapterByN(chapter.n + 1),
  }
}

/* ------------------------------------------------------------ the corpus */

// Vite resolves this glob at build time; it is empty when the PDF has not been
// ingested, which is the expected state of a fresh clone.
const corpusFiles = import.meta.glob('../../data/corpus/*.json')

let manifest = null

export function hasCorpus() {
  return Object.keys(corpusFiles).some((p) => !p.endsWith('index.json'))
}

export async function corpusIndex() {
  if (manifest !== null) return manifest
  const key = Object.keys(corpusFiles).find((p) => p.endsWith('index.json'))
  if (!key) return (manifest = false)
  try {
    const mod = await corpusFiles[key]()
    return (manifest = mod.default ?? mod)
  } catch {
    return (manifest = false)
  }
}

const textCache = new Map()

/** Full extracted text for a chapter, or null when the corpus is absent. */
export async function chapterText(id) {
  if (textCache.has(id)) return textCache.get(id)
  const key = Object.keys(corpusFiles).find((p) => p.endsWith(`/${id}.json`))
  if (!key) {
    textCache.set(id, null)
    return null
  }
  try {
    const mod = await corpusFiles[key]()
    const value = mod.default ?? mod
    textCache.set(id, value)
    return value
  } catch {
    textCache.set(id, null)
    return null
  }
}

/* -------------------------------------------------------------- summary */

export const stats = {
  chapters: codex.chapters.length,
  spheres: codex.spheres.length,
  questions: codex.chapters.reduce((a, c) => a + c.trial.length, 0),
  minutes: codex.chapters.reduce((a, c) => a + c.minutes, 0),
}
