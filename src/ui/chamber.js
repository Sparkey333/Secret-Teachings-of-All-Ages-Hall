/**
 * A Chamber: one chapter. Its bespoke 3D visual fills the left; the panel on
 * the right carries three modes — Chamber (overview), Reading, and Trial.
 */

import { el, clear, shuffled } from './dom.js'
import { codex, chapterById, chapterText, neighbours, sphereOf, hasCorpus } from '../core/codex.js'
import * as state from '../core/state.js'
import { ROUTES, go, toast } from './shell.js'
import { buildVisual } from '../three/visuals/index.js'

export function renderChamber(host, engine, chapterId) {
  const chapter = chapterById(chapterId)
  if (!chapter) {
    go(ROUTES.dashboard)
    return () => {}
  }

  clear(host)
  const sphere = sphereOf(chapter)
  const { prev, next } = neighbours(chapter)

  engine.mount(buildVisual(chapter))
  engine.setViewOffset(0.22)
  state.markSeen(chapter.id)

  const stage = el('div', { class: 'chamber__stage' }, [
    el('div', { class: 'chamber__caption' }, [
      el('p', { class: 'eyebrow', text: `Plate — ${sphere.name}` }),
      el('p', { text: chapter.plate }),
    ]),
  ])

  const panel = el('div', { class: 'panel' })
  const wrap = el('div', { class: 'chamber' }, [stage, panel])
  host.append(wrap)

  /* ------------------------------------------------------------- header */
  const back = el('button', { class: 'back', onClick: () => go(ROUTES.dashboard) }, '← Codex')
  const prevBtn = el(
    'button',
    { class: 'back', disabled: !prev, onClick: () => prev && go(ROUTES.gate(prev.id)) },
    '‹',
  )
  const nextBtn = el(
    'button',
    { class: 'back', disabled: !next, onClick: () => next && go(ROUTES.gate(next.id)) },
    '›',
  )

  const marks = el('div', { class: 'gate__marks', style: { marginLeft: 'auto' } })

  panel.append(el('div', { class: 'panel__top' }, [back, prevBtn, nextBtn, marks]))
  panel.append(
    el('p', {
      class: 'eyebrow',
      text: `Gate ${String(chapter.n).padStart(2, '0')} · Sphere ${sphere.n} — ${sphere.name}`,
    }),
    el('h1', { class: 'display', style: { fontSize: 'clamp(1.3rem,2.4vw,1.85rem)' }, text: chapter.short }),
    el('p', {
      style: { color: 'var(--vellum-faint)', fontSize: '.82rem', lineHeight: '1.5', margin: '0 0 .4rem' },
      text: chapter.title,
    }),
  )

  /* --------------------------------------------------------------- tabs */
  const tabs = el('div', { class: 'tabs', role: 'tablist' })
  const body = el('div', {})
  panel.append(tabs, body)

  const TABS = [
    { id: 'chamber', label: 'Chamber' },
    { id: 'reading', label: 'Reading' },
    { id: 'trial', label: 'Trial' },
  ]
  let active = 'chamber'

  const tabButtons = TABS.map((t) =>
    el(
      'button',
      {
        class: 'tab',
        role: 'tab',
        'aria-selected': String(t.id === active),
        onClick: () => {
          active = t.id
          paint()
        },
      },
      t.label,
    ),
  )
  tabs.append(...tabButtons)

  /* -------------------------------------------------------------- views */

  function viewChamber() {
    const s = state.chapterState(chapter.id)
    const frag = document.createDocumentFragment()

    frag.append(
      el('h2', { class: 'section', text: 'Synopsis' }),
      el('div', { class: 'prose' }, [el('p', { class: 'drop', text: chapter.synopsis })]),

      el('h2', { class: 'section', text: 'Key concepts' }),
      el(
        'ul',
        { class: 'list' },
        chapter.concepts.map((c) => el('li', { text: c })),
      ),

      el('h2', { class: 'section', text: 'Symbols in this chamber' }),
      el(
        'div',
        { class: 'glyphs' },
        chapter.symbols.map((sym) =>
          el('div', { class: 'chip' }, [el('b', { text: sym.g }), sym.n]),
        ),
      ),

      el('h2', { class: 'section', text: 'Figures' }),
      el(
        'div',
        { class: 'tags' },
        chapter.figures.map((f) => el('span', { class: 'tag', text: f })),
      ),

      el('h2', { class: 'section', text: 'Visualization' }),
      el('p', {
        style: { color: 'var(--vellum-dim)', fontSize: '.88rem', lineHeight: '1.6', margin: 0 },
        text: `Archetype: ${chapter.visual.archetype}${chapter.visual.mode ? ` · ${chapter.visual.mode}` : ''}. Move the pointer to shift the view.`,
      }),
    )

    const row = el('div', { class: 'btn-row' })
    row.append(
      el(
        'button',
        {
          class: `btn ${s.read ? 'btn--ghost' : 'btn--solid'}`,
          disabled: s.read,
          onClick: () => {
            if (state.attune(chapter.id)) {
              toast('Attunement', `${chapter.short} — +${state.AWARD.attune} lumen`)
              checkSphere()
            }
            paint()
          },
        },
        s.read ? '✦ Attuned' : 'Mark attuned',
      ),
      el(
        'button',
        {
          class: 'btn',
          onClick: () => {
            active = 'reading'
            paint()
          },
        },
        'Open the reading',
      ),
      el(
        'button',
        {
          class: s.passed ? 'btn btn--seal' : 'btn',
          onClick: () => {
            active = 'trial'
            paint()
          },
        },
        s.passed ? '✦ Sealed' : 'Take the trial',
      ),
    )
    frag.append(row)
    return frag
  }

  function viewReading() {
    const frag = document.createDocumentFragment()
    const s = state.chapterState(chapter.id)

    const prose = el('div', { class: 'prose reader' })
    frag.append(el('h2', { class: 'section', text: 'Reading' }), prose)

    if (!hasCorpus()) {
      prose.append(
        el('div', {
          class: 'reader__note',
          html:
            `<b>Synopsis mode.</b> The seed PDF has not been ingested, so the full chapter text ` +
            `is not available. Drop the book at <code>source/secret-teachings-of-all-ages.pdf</code> ` +
            `and run <code>npm run ingest</code> to unlock Full Text mode here.`,
        }),
      )
      prose.append(el('p', { class: 'drop', text: chapter.synopsis }))
      for (const c of chapter.concepts) {
        prose.append(el('p', { text: c + '.' }))
      }
    } else {
      prose.append(el('p', { style: { color: 'var(--vellum-faint)' }, text: 'Loading chapter text…' }))
      chapterText(chapter.id).then((doc) => {
        clear(prose)
        if (!doc || !doc.paragraphs?.length) {
          prose.append(
            el('div', {
              class: 'reader__note',
              text: 'This chapter was not located in the ingested PDF. Showing the synopsis instead.',
            }),
            el('p', { class: 'drop', text: chapter.synopsis }),
          )
          return
        }
        prose.append(
          el('div', {
            class: 'reader__note',
            text: `Full text · pages ${doc.startPage}–${doc.endPage} · ${doc.words.toLocaleString()} words`,
          }),
        )
        doc.paragraphs.forEach((p, i) => {
          prose.append(el('p', { class: i === 0 ? 'drop' : '', text: p }))
        })
      })
    }

    const row = el('div', { class: 'btn-row' })
    row.append(
      el(
        'button',
        {
          class: `btn ${s.read ? 'btn--ghost' : 'btn--solid'}`,
          disabled: s.read,
          onClick: () => {
            if (state.attune(chapter.id)) {
              toast('Attunement', `${chapter.short} — +${state.AWARD.attune} lumen`)
              checkSphere()
            }
            paint()
          },
        },
        s.read ? '✦ Attuned' : 'Mark attuned',
      ),
      el(
        'button',
        {
          class: 'btn',
          onClick: () => {
            active = 'trial'
            paint()
          },
        },
        'To the trial →',
      ),
    )
    frag.append(row)
    return frag
  }

  /* -------------------------------------------------------------- trial */
  let answers = null
  let submitted = false
  let order = null

  function viewTrial() {
    const frag = document.createDocumentFragment()
    const s = state.chapterState(chapter.id)
    const questions = chapter.trial

    if (!order) {
      // Options are shuffled per attempt so the answer position is never learnable.
      order = questions.map((q, qi) => shuffled(q.a, (chapter.n * 977 + qi * 31 + s.attempts * 7) | 0))
    }
    if (!answers) answers = new Array(questions.length).fill(null)

    frag.append(
      el('h2', { class: 'section', text: 'Trial of the gate' }),
      el('p', {
        style: { color: 'var(--vellum-dim)', fontSize: '.88rem', lineHeight: '1.6', margin: '0 0 1.2rem' },
        text: `Answer every question correctly to seal this gate. Attempts: ${s.attempts}. Best: ${s.best}/${questions.length}.`,
      }),
    )

    if (submitted) {
      const score = questions.reduce((a, q, i) => a + (answers[i] === q.c ? 1 : 0), 0)
      const passed = score === questions.length
      frag.append(
        el('div', { class: `verdict verdict--${passed ? 'pass' : 'fail'}` }, [
          passed
            ? `✦ Sealed — ${score}/${questions.length}. The gate is complete.`
            : `${score}/${questions.length}. Read the notes below, then attempt the trial again.`,
        ]),
      )
    }

    questions.forEach((q, qi) => {
      const opts = el('div', { class: 'opts' })
      order[qi].forEach(({ v, i }, oi) => {
        const chosen = answers[qi] === i
        let cls = 'opt'
        if (submitted) {
          if (i === q.c) cls += ' correct'
          else if (chosen) cls += ' wrong'
        }
        opts.append(
          el(
            'button',
            {
              class: cls,
              'aria-pressed': String(chosen),
              disabled: submitted,
              onClick: () => {
                answers[qi] = i
                paint()
              },
            },
            [el('i', { text: 'ABCD'[oi] }), v],
          ),
        )
      })

      const card = el('div', { class: 'q' }, [
        el('div', { class: 'q__n', text: `QUESTION ${qi + 1} OF ${questions.length}` }),
        el('div', { class: 'q__t', text: q.q }),
        opts,
      ])
      if (submitted && q.note) {
        card.append(el('div', { class: 'q__note', html: `<b>Why:</b> ${q.note}` }))
      }
      frag.append(card)
    })

    const row = el('div', { class: 'btn-row' })
    if (!submitted) {
      row.append(
        el(
          'button',
          {
            class: 'btn btn--solid',
            disabled: answers.some((a) => a === null),
            onClick: () => {
              submitted = true
              const score = questions.reduce((a, q, i) => a + (answers[i] === q.c ? 1 : 0), 0)
              const { newlySealed } = state.recordTrial(chapter.id, score, questions.length)
              if (newlySealed) {
                toast('Seal', `${chapter.short} — +${state.AWARD.seal} lumen`, 'seal')
                checkSphere()
              }
              paint()
            },
          },
          'Submit the trial',
        ),
      )
    } else {
      row.append(
        el(
          'button',
          {
            class: 'btn',
            onClick: () => {
              submitted = false
              answers = null
              order = null
              paint()
            },
          },
          state.chapterState(chapter.id).passed ? 'Attempt again' : 'Retake the trial',
        ),
      )
      if (next) {
        row.append(
          el('button', { class: 'btn btn--ghost', onClick: () => go(ROUTES.gate(next.id)) }, 'Next gate →'),
        )
      }
    }
    frag.append(row)
    return frag
  }

  /* ------------------------------------------------------------- sphere */
  let knownKeys = state.overall(codex).keysWon
  function checkSphere() {
    const o = state.overall(codex)
    if (o.keysWon > knownKeys) {
      const won = o.keys.filter((k) => k.won)
      const newest = won[won.length - 1]
      toast('Key won', `${newest.sphere.key} — ${newest.sphere.name}`, 'seal')
      knownKeys = o.keysWon
    }
    if (o.adytum) toast('The Adytum', 'All eight keys are yours. The Adytum stands open.', 'seal')
  }

  /* --------------------------------------------------------------- paint */
  function paint() {
    tabButtons.forEach((b, i) => b.setAttribute('aria-selected', String(TABS[i].id === active)))
    const s = state.chapterState(chapter.id)
    clear(marks).append(
      el('span', { class: `pip ${s.read ? 'read' : ''}` }),
      el('span', { class: `pip ${s.passed ? 'on' : ''}` }),
    )
    clear(body)
    body.append(active === 'reading' ? viewReading() : active === 'trial' ? viewTrial() : viewChamber())
  }

  paint()
  const unsub = state.subscribe(() => {
    const s = state.chapterState(chapter.id)
    clear(marks).append(
      el('span', { class: `pip ${s.read ? 'read' : ''}` }),
      el('span', { class: `pip ${s.passed ? 'on' : ''}` }),
    )
  })

  const onKey = (e) => {
    if (e.target.matches('input, textarea')) return
    if (e.key === 'Escape') go(ROUTES.dashboard)
    if (e.key === 'ArrowLeft' && prev) go(ROUTES.gate(prev.id))
    if (e.key === 'ArrowRight' && next) go(ROUTES.gate(next.id))
  }
  window.addEventListener('keydown', onKey)

  return () => {
    unsub()
    window.removeEventListener('keydown', onKey)
    engine.setViewOffset(0)
  }
}
