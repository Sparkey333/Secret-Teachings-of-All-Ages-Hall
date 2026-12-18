/**
 * The Lexicon screen: every symbol, figure and concept in the book, indexed
 * and cross-linked to the chambers it appears in.
 */

import { el, clear } from './dom.js'
import { lexicon, lexiconStats, recurring, search } from '../core/lexicon.js'
import { codex } from '../core/codex.js'
import { ROUTES, go } from './shell.js'
import { buildVisual } from '../three/visuals/index.js'

const TABS = [
  { id: 'recurring', label: 'Recurring', hint: 'Motifs that surface in more than one chamber — Paracelsus in eight, Fludd in six' },
  { id: 'symbols', label: 'Symbols', hint: 'Every glyph named in the book' },
  { id: 'figures', label: 'Figures', hint: 'People, deities and personifications' },
  { id: 'concepts', label: 'Concepts', hint: 'The key ideas of each chamber, in reading order' },
]

export function renderLexicon(host, engine) {
  clear(host)

  engine.mount(
    buildVisual({
      n: 0,
      visual: { archetype: 'glyphfield', mode: 'bestiary', palette: 'bone', seed: 2024 },
    }),
  )
  engine.setViewOffset(0)

  const screen = el('div', { class: 'screen screen--panel' })
  host.append(screen)

  let active = 'recurring'
  let query = ''

  const input = el('input', {
    type: 'search',
    placeholder: 'Search the whole codex — chambers, symbols, figures, concepts…',
    autocomplete: 'off',
    spellcheck: 'false',
  })
  input.addEventListener('input', () => {
    query = input.value.trim()
    paint()
  })

  const tabsRow = el('div', { class: 'tabs', role: 'tablist' })
  const tabButtons = TABS.map((t) =>
    el(
      'button',
      {
        class: 'tab',
        role: 'tab',
        title: t.hint,
        onClick: () => {
          active = t.id
          input.value = ''
          query = ''
          paint()
        },
      },
      t.label,
    ),
  )
  tabsRow.append(...tabButtons)

  const body = el('div', {})

  screen.append(
    el('p', { class: 'eyebrow', text: 'Index' }),
    el('h1', { class: 'display', text: 'The Lexicon' }),
    el('p', {
      class: 'lede',
      text:
        `Every symbol, figure and concept named across the ${codex.chapters.length} chambers, ` +
        `derived from the codex itself so it can never drift out of step with it. ` +
        `What matters most here is recurrence: a motif that surfaces in many chambers ` +
        `is one of the book's load-bearing ideas.`,
    }),
    el('div', { class: 'field field--wide' }, [input]),
    tabsRow,
    body,
  )

  function entryCard(entry) {
    const chapters = entry.chapters
    return el(
      'button',
      {
        class: 'lex',
        onClick: () => go(ROUTES.gate(chapters[0].id)),
        title: `Open ${chapters[0].short}`,
      },
      [
        entry.glyph
          ? el('span', { class: 'lex__glyph', text: entry.glyph })
          : el('span', { class: 'lex__glyph lex__glyph--word', text: entry.name.slice(0, 1) }),
        el('span', { class: 'lex__body' }, [
          el('span', { class: 'lex__name', text: entry.name }),
          el('span', {
            class: 'lex__meta',
            text:
              chapters.length === 1
                ? `Gate ${chapters[0].n} — ${chapters[0].short}`
                : `${chapters.length} chambers · ${chapters
                    .slice(0, 4)
                    .map((c) => c.n)
                    .join(', ')}${chapters.length > 4 ? '…' : ''}`,
          }),
        ]),
        entry.variants?.length
          ? el('span', { class: 'lex__variants', text: entry.variants.join(' ') })
          : null,
      ],
    )
  }

  function resultRow(r) {
    const ch = r.chapter
    const label =
      r.kind === 'chapter'
        ? ch.short
        : `${r.entry.glyph ? r.entry.glyph + '  ' : ''}${r.entry.name}`
    return el(
      'button',
      { class: 'lex', onClick: () => go(ROUTES.gate(ch.id)) },
      [
        el('span', { class: 'lex__glyph lex__glyph--word', text: r.kind === 'chapter' ? '◈' : '·' }),
        el('span', { class: 'lex__body' }, [
          el('span', { class: 'lex__name', text: label }),
          el('span', {
            class: 'lex__meta',
            text: `Gate ${ch.n} — ${ch.short} · matched ${r.matched.join(', ')}`,
          }),
        ]),
        el('span', { class: 'tag', text: r.kind }),
      ],
    )
  }

  function paint() {
    tabButtons.forEach((b, i) => b.setAttribute('aria-selected', String(TABS[i].id === active && !query)))
    clear(body)

    if (query) {
      const results = search(query)
      body.append(
        el('h2', {
          class: 'section',
          text: results.length ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No results',
        }),
      )
      if (!results.length) {
        body.append(
          el('p', {
            style: { color: 'var(--vellum-faint)', fontSize: '.9rem' },
            text: 'Try a shorter term, or a symbol name such as "serpent", "pillar" or "rose".',
          }),
        )
        return
      }
      body.append(el('div', { class: 'lex-grid' }, results.map(resultRow)))
      return
    }

    const tab = TABS.find((t) => t.id === active)
    const entries =
      active === 'recurring' ? recurring : lexicon[active] ?? []

    body.append(
      el('h2', { class: 'section', text: `${tab.label} — ${entries.length}` }),
      el('p', {
        style: { color: 'var(--vellum-dim)', fontSize: '.88rem', margin: '0 0 1rem', maxWidth: '68ch' },
        text: tab.hint,
      }),
      el('div', { class: 'lex-grid' }, entries.map(entryCard)),
    )
  }

  screen.append(
    el('hr', { class: 'rule' }),
    el('div', { class: 'tags' }, [
      el('span', { class: 'tag', text: `${lexiconStats.symbols} symbols` }),
      el('span', { class: 'tag', text: `${lexiconStats.figures} figures` }),
      el('span', { class: 'tag', text: `${lexiconStats.concepts} concepts` }),
      el('span', { class: 'tag', text: `${lexiconStats.recurring} recurring motifs` }),
    ]),
  )

  paint()
  setTimeout(() => input.focus(), 60)
  return () => {}
}
