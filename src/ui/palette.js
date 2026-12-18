/**
 * Command palette — Ctrl/Cmd+K or "/" from anywhere.
 *
 * One box over the whole codex: chambers, symbols, figures, concepts, plus the
 * standing destinations. Arrow keys move, Enter opens, Escape closes.
 */

import { el, clear } from './dom.js'
import { search } from '../core/lexicon.js'
import { ROUTES, go } from './shell.js'

const DESTINATIONS = [
  { label: 'The Codex — all gates', glyph: '◈', hash: ROUTES.dashboard, terms: 'codex dashboard gates home map orrery' },
  { label: 'The Lexicon — symbols and figures', glyph: '❖', hash: ROUTES.lexicon, terms: 'lexicon index symbols figures concepts glossary' },
  { label: 'The Grand Trial — full examination', glyph: '✵', hash: ROUTES.grand, terms: 'grand trial exam test quiz examination' },
  { label: 'The Adytum — certificate', glyph: '✥', hash: ROUTES.adytum, terms: 'adytum certificate keys completion diploma' },
  { label: 'About — sources and progression', glyph: '❋', hash: ROUTES.about, terms: 'about help sources progression reset ingest pdf' },
]

export function installPalette() {
  const input = el('input', {
    type: 'text',
    placeholder: 'Search chambers, symbols, figures…',
    autocomplete: 'off',
    spellcheck: 'false',
    'aria-label': 'Search the codex',
  })
  const list = el('div', { class: 'cmdk__list', role: 'listbox' })
  const panel = el('div', { class: 'cmdk__panel' }, [
    el('div', { class: 'cmdk__search' }, [el('span', { text: '⌕' }), input]),
    list,
    el('div', { class: 'cmdk__foot' }, [
      el('span', { html: '<b>↑↓</b> move' }),
      el('span', { html: '<b>↵</b> open' }),
      el('span', { html: '<b>esc</b> close' }),
    ]),
  ])
  const root = el('div', { class: 'cmdk', hidden: true }, [panel])
  document.body.append(root)

  let items = []
  let cursor = 0
  let open = false

  function rows() {
    const q = input.value.trim()
    if (!q) {
      return DESTINATIONS.map((d) => ({
        glyph: d.glyph,
        label: d.label,
        meta: 'Go to',
        hash: d.hash,
      }))
    }

    const dest = DESTINATIONS.filter((d) =>
      (d.label + ' ' + d.terms).toLowerCase().includes(q.toLowerCase()),
    ).map((d) => ({ glyph: d.glyph, label: d.label, meta: 'Go to', hash: d.hash }))

    const found = search(q, { limit: 24 }).map((r) => {
      const ch = r.chapter
      if (r.kind === 'chapter') {
        return {
          glyph: '◈',
          label: ch.short,
          meta: `Gate ${ch.n} · matched ${r.matched.join(', ')}`,
          hash: ROUTES.gate(ch.id),
        }
      }
      return {
        glyph: r.entry.glyph ?? '·',
        label: r.entry.name,
        meta: `${r.kind} · Gate ${ch.n} — ${ch.short}`,
        hash: ROUTES.gate(ch.id),
      }
    })

    return [...dest, ...found]
  }

  function paint() {
    items = rows()
    if (cursor >= items.length) cursor = Math.max(0, items.length - 1)
    clear(list)
    if (!items.length) {
      list.append(el('div', { class: 'cmdk__empty', text: 'Nothing matches that.' }))
      return
    }
    items.forEach((it, i) => {
      const row = el(
        'button',
        {
          class: `cmdk__row ${i === cursor ? 'is-on' : ''}`,
          role: 'option',
          'aria-selected': String(i === cursor),
          onClick: () => choose(i),
          onMouseenter: () => {
            cursor = i
            paintCursor()
          },
        },
        [
          el('span', { class: 'cmdk__glyph', text: it.glyph }),
          el('span', {}, [
            el('span', { class: 'cmdk__label', text: it.label }),
            el('span', { class: 'cmdk__meta', text: it.meta }),
          ]),
        ],
      )
      list.append(row)
    })
  }

  function paintCursor() {
    ;[...list.children].forEach((c, i) => {
      c.classList?.toggle('is-on', i === cursor)
      c.setAttribute?.('aria-selected', String(i === cursor))
    })
  }

  function choose(i) {
    const it = items[i]
    if (!it) return
    hide()
    go(it.hash)
  }

  function show() {
    open = true
    root.hidden = false
    input.value = ''
    cursor = 0
    paint()
    // Focus synchronously: a deferred focus loses any keystrokes typed in the
    // same tick the palette opens.
    input.focus()
    requestAnimationFrame(() => input.focus())
  }

  function hide() {
    open = false
    root.hidden = true
    input.blur()
  }

  input.addEventListener('input', () => {
    cursor = 0
    paint()
  })

  root.addEventListener('pointerdown', (e) => {
    if (e.target === root) hide()
  })

  window.addEventListener('keydown', (e) => {
    const typing = /^(input|textarea|select)$/i.test(e.target?.tagName ?? '')

    if (!open) {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        show()
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        show()
      }
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      hide()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      cursor = Math.min(cursor + 1, items.length - 1)
      paintCursor()
      list.children[cursor]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      cursor = Math.max(cursor - 1, 0)
      paintCursor()
      list.children[cursor]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(cursor)
    }
  })

  return { show, hide }
}
