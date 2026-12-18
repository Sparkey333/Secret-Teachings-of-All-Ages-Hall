/**
 * The Lexicon: a derived index over the whole codex.
 *
 * Nothing here is authored separately — every entry is built from
 * `data/codex.json` at load, so the index can never drift from the chapters it
 * points at. Symbols and figures recur across chambers, and those recurrences
 * are the interesting part: they are what shows a motif running through the book.
 */

import { codex } from './codex.js'

/** Fold to a comparable key: case and punctuation insensitive. */
function key(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function buildIndex() {
  const symbols = new Map()
  const figures = new Map()
  const concepts = []

  for (const ch of codex.chapters) {
    for (const sym of ch.symbols) {
      const k = key(sym.n)
      if (!symbols.has(k)) {
        symbols.set(k, { kind: 'symbol', glyph: sym.g, name: sym.n, chapters: [] })
      }
      const entry = symbols.get(k)
      entry.chapters.push(ch)
      // Keep the first glyph but collect any variants seen elsewhere.
      if (sym.g !== entry.glyph) {
        entry.variants = [...new Set([...(entry.variants ?? []), sym.g])]
      }
    }

    for (const fig of ch.figures) {
      const k = key(fig)
      if (!figures.has(k)) figures.set(k, { kind: 'figure', name: fig, chapters: [] })
      figures.get(k).chapters.push(ch)
    }

    for (const concept of ch.concepts) {
      concepts.push({ kind: 'concept', name: concept, chapters: [ch] })
    }
  }

  const byReach = (a, b) => b.chapters.length - a.chapters.length || a.name.localeCompare(b.name)

  return {
    symbols: [...symbols.values()].sort(byReach),
    figures: [...figures.values()].sort(byReach),
    concepts: concepts.sort((a, b) => a.chapters[0].n - b.chapters[0].n),
  }
}

export const lexicon = buildIndex()

export const allEntries = [...lexicon.symbols, ...lexicon.figures, ...lexicon.concepts]

/** Entries appearing in more than one chamber — the book's load-bearing motifs. */
export const recurring = allEntries
  .filter((e) => e.chapters.length >= 2)
  .sort((a, b) => b.chapters.length - a.chapters.length || a.name.localeCompare(b.name))

export const lexiconStats = {
  symbols: lexicon.symbols.length,
  figures: lexicon.figures.length,
  concepts: lexicon.concepts.length,
  recurring: recurring.length,
}

/* ------------------------------------------------------------- searching */

/**
 * Search chapters and lexicon entries together.
 *
 * Scoring is deliberately simple and explainable: an exact token match on a
 * title or name outranks a prefix match, which outranks a match anywhere in
 * the supporting text. Every result says which field it matched on.
 */
export function search(raw, { limit = 40 } = {}) {
  const q = key(raw)
  if (q.length < 2) return []
  const terms = q.split(' ').filter(Boolean)
  const results = []

  const score = (haystack, weight) => {
    const h = key(haystack)
    let total = 0
    for (const t of terms) {
      const at = h.indexOf(t)
      if (at === -1) return 0
      // Word-boundary hits beat mid-word ones; earlier hits beat later.
      const boundary = at === 0 || h[at - 1] === ' '
      total += weight * (boundary ? 1 : 0.45) * (1 + 1 / (1 + at / 12))
    }
    return total
  }

  for (const ch of codex.chapters) {
    const hits = [
      ['title', score(ch.short, 10) + score(ch.title, 7)],
      ['synopsis', score(ch.synopsis, 3)],
      ['concepts', score(ch.concepts.join(' | '), 4)],
      ['figures', score(ch.figures.join(' | '), 4)],
      ['symbols', score(ch.symbols.map((s) => s.n).join(' | '), 4)],
      ['plate', score(ch.plate, 2)],
    ].filter(([, s]) => s > 0)

    if (hits.length) {
      const total = hits.reduce((a, [, s]) => a + s, 0)
      results.push({
        kind: 'chapter',
        chapter: ch,
        score: total,
        matched: hits.map(([f]) => f),
      })
    }
  }

  for (const entry of allEntries) {
    const s = score(entry.name, entry.kind === 'concept' ? 5 : 9)
    if (s > 0) {
      results.push({
        kind: entry.kind,
        entry,
        chapter: entry.chapters[0],
        score: s + entry.chapters.length * 0.4,
        matched: [entry.kind],
      })
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit)
}
