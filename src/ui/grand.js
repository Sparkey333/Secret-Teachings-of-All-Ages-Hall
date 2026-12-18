/**
 * The Grand Trial — a 24-question examination drawn from the whole bank of 138,
 * sampled across all eight spheres so no sphere can be skipped.
 *
 * Distinct from a chamber's own trial: it is unlocked by holding all eight Keys,
 * it is timed against no clock but recorded as a best score, and passing it at
 * distinction is what the certificate reports as the final mark.
 */

import { el, clear, shuffled } from './dom.js'
import { codex } from '../core/codex.js'
import * as state from '../core/state.js'
import { ROUTES, go, toast } from './shell.js'
import { buildVisual } from '../three/visuals/index.js'

const SIZE = 24
const PASS = 0.75
const DISTINCTION = 0.92

/** Sample questions evenly across spheres, deterministically for a given seed. */
function assemble(seed) {
  const bank = []
  for (const sphere of codex.spheres) {
    const pool = []
    for (const ch of codex.chapters.filter((c) => c.sphere === sphere.id)) {
      ch.trial.forEach((q, qi) => pool.push({ q, ch, qi }))
    }
    bank.push({ sphere, pool })
  }

  const perSphere = Math.floor(SIZE / bank.length)
  let remainder = SIZE - perSphere * bank.length
  const picked = []

  bank.forEach((b, bi) => {
    const take = perSphere + (remainder-- > 0 ? 1 : 0)
    const order = shuffled(b.pool, (seed * 31 + bi * 7919) | 0)
    for (let i = 0; i < Math.min(take, order.length); i++) picked.push(order[i].v)
  })

  return shuffled(picked, seed).map((x) => x.v)
}

export function renderGrandTrial(host, engine) {
  clear(host)

  engine.mount(
    buildVisual({
      n: 0,
      visual: { archetype: 'seals', mode: 'apocalypse', palette: 'gold', seed: 777 },
    }),
  )
  engine.setViewOffset(0)

  const screen = el('div', { class: 'screen screen--panel' })
  host.append(screen)

  let seed = Date.now() & 0xffff
  let questions = null
  let answers = null
  let order = null
  let submitted = false
  let started = false

  function begin() {
    seed = (Date.now() ^ (Math.random() * 1e9)) & 0xffff
    questions = assemble(seed)
    answers = new Array(questions.length).fill(null)
    order = questions.map((item, i) => shuffled(item.q.a, (seed + i * 101) | 0))
    submitted = false
    started = true
    paint()
  }

  function paint() {
    clear(screen)
    const o = state.overall(codex)
    const record = state.grandRecord()

    screen.append(
      el('p', { class: 'eyebrow', text: 'Examination' }),
      el('h1', { class: 'display', text: 'The Grand Trial' }),
    )

    if (!o.adytum) {
      screen.append(
        el('p', {
          class: 'lede',
          text:
            `A ${SIZE}-question examination drawn from the whole bank of ${state.bankSize(codex)}, ` +
            `sampled across all eight spheres. It opens once you hold all eight Keys — ` +
            `it is meant as the test of the finished course, not a shortcut through it.`,
        }),
        el('div', { class: 'locked' }, [
          el('div', { class: 'big', text: '✵' }),
          el('div', {
            html: `<b>${o.keysWon}</b> of ${o.keys.length} keys held &nbsp;·&nbsp; <b>${o.complete}</b> of ${o.total} gates complete`,
          }),
          el('div', { class: 'track', style: { margin: '1rem auto', maxWidth: '320px' } }, [
            el('i', { style: { width: `${Math.round(o.ratio * 100)}%` } }),
          ]),
        ]),
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn', onClick: () => go(ROUTES.dashboard) }, '← Return to the Codex'),
        ]),
      )
      return
    }

    if (!started) {
      screen.append(
        el('p', {
          class: 'lede',
          text:
            `${SIZE} questions, drawn fresh each attempt from all ${state.bankSize(codex)} in the bank ` +
            `and balanced across the eight spheres. ${Math.round(PASS * 100)}% passes; ` +
            `${Math.round(DISTINCTION * 100)}% earns distinction, which the certificate records.`,
        }),
      )

      if (record.attempts) {
        screen.append(
          el('div', { class: `verdict verdict--${record.best / SIZE >= PASS ? 'pass' : 'fail'}` }, [
            `Best so far: ${record.best}/${SIZE} (${Math.round((record.best / SIZE) * 100)}%) ` +
              `across ${record.attempts} attempt${record.attempts === 1 ? '' : 's'}` +
              (record.distinction ? ' — distinction held.' : '.'),
          ]),
        )
      }

      screen.append(
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn btn--solid', onClick: begin }, record.attempts ? 'Attempt again' : 'Begin the Grand Trial'),
          el('button', { class: 'btn btn--ghost', onClick: () => go(ROUTES.adytum) }, 'To the Adytum →'),
        ]),
      )
      return
    }

    const answered = answers.filter((a) => a !== null).length
    const score = submitted ? questions.reduce((a, item, i) => a + (answers[i] === item.q.c ? 1 : 0), 0) : 0

    if (submitted) {
      const pct = score / questions.length
      const tier = pct >= DISTINCTION ? 'distinction' : pct >= PASS ? 'pass' : 'fail'
      screen.append(
        el('div', { class: `verdict verdict--${tier === 'fail' ? 'fail' : 'pass'}` }, [
          tier === 'distinction'
            ? `✦ Distinction — ${score}/${questions.length} (${Math.round(pct * 100)}%).`
            : tier === 'pass'
              ? `Passed — ${score}/${questions.length} (${Math.round(pct * 100)}%). Distinction is ${Math.round(DISTINCTION * 100)}%.`
              : `${score}/${questions.length} (${Math.round(pct * 100)}%). ${Math.round(PASS * 100)}% is needed to pass — the notes below show where each one went.`,
        ]),
      )
    } else {
      screen.append(
        el('div', { style: { maxWidth: '640px', marginBottom: '1.4rem' } }, [
          el('div', { class: 'hud__stat', style: { marginBottom: '.5rem' } }, [
            `${answered} of ${questions.length} answered`,
          ]),
          el('div', { class: 'track' }, [
            el('i', { style: { width: `${(answered / questions.length) * 100}%` } }),
          ]),
        ]),
      )
    }

    const wrap = el('div', { style: { maxWidth: '820px' } })
    questions.forEach((item, qi) => {
      const q = item.q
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
        el('div', { class: 'q__n', text: `${qi + 1} OF ${questions.length} · GATE ${item.ch.n} — ${item.ch.short.toUpperCase()}` }),
        el('div', { class: 'q__t', text: q.q }),
        opts,
      ])
      if (submitted) {
        card.append(
          el('div', { class: 'q__note' }, [
            el('span', { html: `<b>Why:</b> ${q.note}` }),
            el(
              'button',
              {
                class: 'btn btn--ghost',
                style: { marginTop: '.6rem', display: 'block' },
                onClick: () => go(ROUTES.gate(item.ch.id)),
              },
              `Revisit Gate ${item.ch.n} →`,
            ),
          ]),
        )
      }
      wrap.append(card)
    })
    screen.append(wrap)

    const row = el('div', { class: 'btn-row' })
    if (!submitted) {
      row.append(
        el(
          'button',
          {
            class: 'btn btn--solid',
            disabled: answered < questions.length,
            onClick: () => {
              submitted = true
              const s = questions.reduce((a, item, i) => a + (answers[i] === item.q.c ? 1 : 0), 0)
              const res = state.recordGrand(s, questions.length, DISTINCTION)
              if (res.newBest) toast('Grand Trial', `New best: ${s}/${questions.length}`, 'seal')
              if (res.newDistinction) toast('Distinction', 'Recorded on your certificate.', 'seal')
              paint()
              window.scrollTo?.({ top: 0 })
              screen.scrollTop = 0
            },
          },
          answered < questions.length ? `Answer all ${questions.length} to submit` : 'Submit the Grand Trial',
        ),
      )
    } else {
      row.append(
        el('button', { class: 'btn', onClick: begin }, 'Attempt again'),
        el('button', { class: 'btn btn--ghost', onClick: () => go(ROUTES.adytum) }, 'To the Adytum →'),
      )
    }
    screen.append(row)
  }

  paint()
  return () => {}
}
