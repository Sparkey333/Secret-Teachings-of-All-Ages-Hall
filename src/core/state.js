/**
 * Progression state.
 *
 * A chapter is a Gate. Reading it earns an Attunement; passing its trial earns
 * a Seal. A Gate with both is Complete. When every Gate in a Sphere is complete
 * the Sphere yields its Key. Eight Keys open the Adytum, which issues the
 * certificate.
 */

const STORAGE_KEY = 'lws.codex.progress.v1'

export const AWARD = { attune: 40, seal: 80 }

export const RANKS = [
  { at: 0, name: 'Neophyte' },
  { at: 360, name: 'Seeker' },
  { at: 960, name: 'Companion' },
  { at: 1800, name: 'Practitioner' },
  { at: 2880, name: 'Adept' },
  { at: 4200, name: 'Hierophant' },
  { at: 5520, name: 'Illuminate' },
]

function blank() {
  return {
    version: 1,
    holder: '',
    started: new Date().toISOString(),
    chapters: {},
    seen: [],
    grand: { attempts: 0, best: 0, outOf: 0, distinction: false, lastAt: null },
  }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return blank()
    const parsed = JSON.parse(raw)
    if (parsed?.version !== 1 || typeof parsed.chapters !== 'object') return blank()
    return { ...blank(), ...parsed }
  } catch {
    return blank()
  }
}

const listeners = new Set()
let data = load()

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    /* private mode or quota — progression stays in memory for the session */
  }
  for (const fn of listeners) fn(data)
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function snapshot() {
  return data
}

function entry(id) {
  if (!data.chapters[id]) {
    data.chapters[id] = { read: false, readAt: null, passed: false, passedAt: null, best: 0, attempts: 0 }
  }
  return data.chapters[id]
}

export function chapterState(id) {
  return data.chapters[id] ?? { read: false, passed: false, best: 0, attempts: 0 }
}

/** Mark a chapter read. Returns true the first time only. */
export function attune(id) {
  const e = entry(id)
  if (e.read) return false
  e.read = true
  e.readAt = new Date().toISOString()
  persist()
  return true
}

/**
 * Record a trial attempt. `score` and `total` are raw counts.
 * A Seal requires a perfect score. Returns { newlySealed, passed }.
 */
export function recordTrial(id, score, total) {
  const e = entry(id)
  e.attempts += 1
  e.best = Math.max(e.best, score)
  const passed = score === total
  const newlySealed = passed && !e.passed
  if (newlySealed) {
    e.passed = true
    e.passedAt = new Date().toISOString()
  }
  persist()
  return { newlySealed, passed }
}

export function setHolder(name) {
  data.holder = String(name ?? '').slice(0, 64)
  persist()
}

export function markSeen(id) {
  if (!data.seen.includes(id)) {
    data.seen.push(id)
    persist()
  }
}

export function reset() {
  data = blank()
  persist()
}

/* ------------------------------------------------------ the Grand Trial */

export function grandRecord() {
  return data.grand ?? { attempts: 0, best: 0, outOf: 0, distinction: false, lastAt: null }
}

/** Total questions available across every chapter. */
export function bankSize(codex) {
  return codex.chapters.reduce((a, c) => a + c.trial.length, 0)
}

/**
 * Record an attempt at the Grand Trial. Only the best score is kept, and
 * distinction once earned is never lost to a later weaker attempt.
 */
export function recordGrand(score, total, distinctionRatio = 0.92) {
  const g = grandRecord()
  const newBest = score > g.best
  const earned = score / total >= distinctionRatio
  const newDistinction = earned && !g.distinction
  data.grand = {
    attempts: g.attempts + 1,
    best: Math.max(g.best, score),
    outOf: total,
    distinction: g.distinction || earned,
    lastAt: new Date().toISOString(),
  }
  persist()
  return { newBest, newDistinction, passed: earned }
}

/* ------------------------------------------------- export and import */

/** The full progression record, as a portable object. */
export function exportProgress() {
  return {
    kind: 'lightwalker.codex.progress',
    exported: new Date().toISOString(),
    data: structuredClone(data),
  }
}

/**
 * Replace progression from a previously exported object. Returns a result
 * rather than throwing, so the UI can report precisely what was wrong.
 */
export function importProgress(payload) {
  try {
    const incoming = payload?.data ?? payload
    if (!incoming || typeof incoming !== 'object') return { ok: false, reason: 'Not an object.' }
    if (incoming.version !== 1) return { ok: false, reason: `Unsupported version: ${incoming.version}` }
    if (!incoming.chapters || typeof incoming.chapters !== 'object') {
      return { ok: false, reason: 'No chapter record found.' }
    }
    const merged = { ...blank(), ...incoming }
    // Keep only well-formed chapter entries; ignore anything unrecognised.
    const chapters = {}
    let kept = 0
    for (const [id, e] of Object.entries(incoming.chapters)) {
      if (!e || typeof e !== 'object') continue
      chapters[id] = {
        read: !!e.read,
        readAt: e.readAt ?? null,
        passed: !!e.passed,
        passedAt: e.passedAt ?? null,
        best: Number.isFinite(e.best) ? e.best : 0,
        attempts: Number.isFinite(e.attempts) ? e.attempts : 0,
      }
      kept++
    }
    merged.chapters = chapters
    merged.holder = typeof incoming.holder === 'string' ? incoming.holder.slice(0, 64) : ''
    data = merged
    persist()
    return { ok: true, chapters: kept }
  } catch (err) {
    return { ok: false, reason: err?.message ?? 'Could not read that file.' }
  }
}

/* ---------------------------------------------------------------- derived */

export function isComplete(id) {
  const e = chapterState(id)
  return e.read && e.passed
}

export function illumination() {
  let total = 0
  for (const e of Object.values(data.chapters)) {
    if (e.read) total += AWARD.attune
    if (e.passed) total += AWARD.seal
  }
  return total
}

export function rank(points = illumination()) {
  let current = RANKS[0]
  for (const r of RANKS) if (points >= r.at) current = r
  const next = RANKS.find((r) => r.at > points) ?? null
  return { ...current, next, points }
}

/** Keys earned, given the codex definition. */
export function keysFor(codex) {
  return codex.spheres.map((s) => {
    const gates = codex.chapters.filter((c) => c.sphere === s.id)
    const done = gates.filter((c) => isComplete(c.id)).length
    return { sphere: s, done, total: gates.length, won: gates.length > 0 && done === gates.length }
  })
}

export function overall(codex) {
  const total = codex.chapters.length
  const read = codex.chapters.filter((c) => chapterState(c.id).read).length
  const sealed = codex.chapters.filter((c) => chapterState(c.id).passed).length
  const complete = codex.chapters.filter((c) => isComplete(c.id)).length
  const keys = keysFor(codex)
  return {
    total,
    read,
    sealed,
    complete,
    keys,
    keysWon: keys.filter((k) => k.won).length,
    ratio: total ? complete / total : 0,
    adytum: keys.length > 0 && keys.every((k) => k.won),
  }
}

/**
 * Deterministic verification code for the certificate. Not cryptographic —
 * it is a human-checkable fingerprint of who completed what and when.
 */
export function verificationCode(codex) {
  const stamp = codex.chapters
    .map((c) => (isComplete(c.id) ? '1' : '0'))
    .join('')
  const basis = `${data.holder}|${stamp}|${data.started}`
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < basis.length; i++) {
    const ch = basis.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0
    h2 = Math.imul(h2 + ch + i, 0x85ebca6b) >>> 0
  }
  const seg = (n) => n.toString(36).toUpperCase().padStart(7, '0').slice(-7)
  return `LWS-${seg(h1)}-${seg(h2)}`
}
