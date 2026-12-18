/**
 * The Adytum — the innermost chamber. Locked until all eight Keys are held;
 * then it issues the LightWalker Studios certificate of completed training.
 */

import { el, clear, fmtMinutes } from './dom.js'
import { codex, stats } from '../core/codex.js'
import * as state from '../core/state.js'
import { ROUTES, go, toast } from './shell.js'
import { buildVisual } from '../three/visuals/index.js'

const CURRICULUM = codex.work.curriculum

export function renderAdytum(host, engine) {
  clear(host)

  // The Adytum uses the closing chapter's orrery, in violet.
  engine.mount(
    buildVisual({
      n: 47,
      visual: { archetype: 'orrery', mode: 'emissaries', palette: 'violet', seed: 4747 },
    }),
  )
  engine.setViewOffset(0)

  const screen = el('div', { class: 'screen screen--panel' })
  host.append(screen)

  function paint() {
    clear(screen)
    const o = state.overall(codex)
    const r = state.rank()

    screen.append(
      el('p', { class: 'eyebrow', text: 'The Eighth Sphere · Innermost' }),
      el('h1', { class: 'display', text: 'The Adytum' }),
    )

    if (!o.adytum) {
      screen.append(
        el('p', {
          class: 'lede',
          text:
            'The Adytum is the sanctuary behind the last veil. It opens to those who hold all ' +
            'eight Keys — that is, to those who have attuned and sealed every gate in every sphere.',
        }),
        el('div', { class: 'locked' }, [
          el('div', { class: 'big', text: '✥' }),
          el('div', {
            html: `<b>${o.keysWon}</b> of ${o.keys.length} keys held &nbsp;·&nbsp; <b>${o.complete}</b> of ${o.total} gates complete`,
          }),
          el('div', { class: 'track', style: { margin: '1rem auto', maxWidth: '320px' } }, [
            el('i', { style: { width: `${Math.round(o.ratio * 100)}%` } }),
          ]),
          el('div', {
            style: { fontSize: '.82rem', marginTop: '.6rem' },
            text: `Rank ${r.name}${r.next ? ` — ${r.next.at - r.points} lumen to ${r.next.name}` : ''}`,
          }),
        ]),
      )

      // Which keys remain.
      const remaining = el('div', { class: 'spheres', style: { marginTop: '1.6rem', maxWidth: '760px' } })
      for (const k of o.keys) {
        remaining.append(
          el('div', { class: 'sphere' }, [
            el('div', { class: 'sphere__head' }, [
              el('div', {
                class: 'sphere__glyph',
                text: k.won ? '✦' : k.sphere.glyph,
                style: { color: k.won ? 'var(--seal)' : 'var(--vellum-faint)' },
              }),
              el('div', {}, [
                el('div', { class: 'sphere__name', text: k.sphere.key }),
                el('div', {
                  class: 'sphere__meta',
                  text: `${k.sphere.name.toUpperCase()} · ${k.done}/${k.total} GATES`,
                }),
              ]),
              el('div', { class: `sphere__key ${k.won ? 'is-won' : ''}`, text: k.won ? 'Held' : 'Sealed' }),
            ]),
          ]),
        )
      }
      screen.append(remaining)
      screen.append(
        el('div', { class: 'btn-row' }, [
          el('button', { class: 'btn', onClick: () => go(ROUTES.dashboard) }, '← Return to the Codex'),
        ]),
      )
      return
    }

    /* --------------------------------------------------- certificate */
    const holder = state.snapshot().holder

    screen.append(
      el('p', {
        class: 'lede',
        text:
          'All eight Keys are held. Every gate is attuned and sealed. Enter the name that ' +
          'should appear on the record, and the certificate is yours to keep.',
      }),
    )

    const input = el('input', {
      type: 'text',
      value: holder,
      placeholder: 'Name of the holder',
      maxlength: '64',
      autocomplete: 'name',
      spellcheck: 'false',
    })
    input.addEventListener('input', () => {
      state.setHolder(input.value)
      nameNode.textContent = input.value.trim() || '—'
      codeNode.textContent = state.verificationCode(codex)
    })

    screen.append(
      el('div', { class: 'field no-print' }, [el('label', { text: 'Holder' }), input]),
    )

    const wrap = el('div', { class: 'cert-wrap' })
    const cert = buildCertificate()
    const nameNode = cert.querySelector('[data-name]')
    const codeNode = cert.querySelector('[data-code]')
    wrap.append(cert)
    screen.append(wrap)

    screen.append(
      el('div', { class: 'btn-row no-print' }, [
        el('button', { class: 'btn btn--solid', onClick: () => window.print() }, 'Print / save as PDF'),
        el(
          'button',
          {
            class: 'btn',
            onClick: () => {
              downloadCertificate(cert)
              toast('Certificate', 'Saved as a standalone HTML file.', 'seal')
            },
          },
          'Download',
        ),
        el('button', { class: 'btn btn--ghost', onClick: () => go(ROUTES.dashboard) }, '← Codex'),
      ]),
    )
  }

  function buildCertificate() {
    const o = state.overall(codex)
    const snap = state.snapshot()
    const r = state.rank()
    const grand = state.grandRecord()
    const holder = (snap.holder || '').trim() || '—'
    const issued = new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })

    return el('div', { class: 'cert' }, [
      el('div', { class: 'cert__studio', text: 'LightWalker Studios' }),
      el('div', { class: 'cert__main' }, [
        el('div', { class: 'cert__seal', text: '☉' }),
        el('div', { class: 'cert__kicker', text: 'Certificate of Completed Training' }),
        el('div', { class: 'cert__name', 'data-name': '', text: holder }),
        el('div', { class: 'cert__body' }, [
          el('span', {
            html:
              `has traversed all <em>${o.total}</em> chambers of the ${CURRICULUM} programme, ` +
              `founded upon <em>The Secret Teachings of All Ages</em> by Manly P. Hall (1928); ` +
              `has attuned and sealed every gate across eight spheres; and holds the eight Keys entire.`,
          }),
        ]),
        el(
          'div',
          { class: 'cert__keys' },
          codex.spheres.map((s) => el('div', { class: 'cert__key', title: s.key, text: s.glyph })),
        ),
        el('div', { class: 'cert__rule' }),
        el('div', { class: 'cert__body' }, [
          el('span', { html: `Conferred rank: <em>${r.name}</em> — ${r.points} lumen` }),
        ]),
        grand.attempts && grand.best
          ? el('div', { class: 'cert__body', style: { marginTop: '.25rem' } }, [
              el('span', {
                html: grand.distinction
                  ? `Grand Trial: <em>passed with distinction</em> — ${grand.best}/${grand.outOf}`
                  : `Grand Trial: best ${grand.best}/${grand.outOf}`,
              }),
            ])
          : null,
      ]),
      el('div', { class: 'cert__foot' }, [
        el('div', {}, [
          el('span', { text: 'ISSUED' }),
          issued,
        ]),
        el('div', { style: { textAlign: 'center' } }, [
          el('span', { text: 'CURRICULUM' }),
          `${o.total} gates · ${stats.questions} trials · ${fmtMinutes(stats.minutes)}`,
        ]),
        el('div', { class: 'r' }, [
          el('span', { text: 'VERIFICATION' }),
          el('span', { 'data-code': '', text: state.verificationCode(codex) }),
        ]),
      ]),
    ])
  }

  /** Export the certificate as a self-contained HTML file. */
  function downloadCertificate(certNode) {
    const css = [...document.styleSheets]
      .flatMap((sheet) => {
        try {
          return [...sheet.cssRules].map((rule) => rule.cssText)
        } catch {
          return []
        }
      })
      .join('\n')

    const holder = (state.snapshot().holder || 'holder').trim() || 'holder'
    const safe = holder.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
    const doc =
      `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<title>Certificate — ${escapeHtml(holder)} — LightWalker Studios</title>` +
      `<style>${css}\nbody{display:grid;place-items:center;min-height:100vh;padding:2rem;overflow:auto}` +
      `.cert-wrap{max-width:1000px;width:100%}</style></head>` +
      `<body><div class="cert-wrap">${certNode.outerHTML}</div></body></html>`

    const blob = new Blob([doc], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = el('a', { href: url, download: `lightwalker-certificate-${safe}.html` })
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  screen.dataset.open = String(state.overall(codex).adytum)
  paint()
  const unsub = state.subscribe(() => {
    // Only repaint wholesale when the lock state could have changed.
    // Repaint only when the lock actually flips, so typing a name is not interrupted.
    const open = String(state.overall(codex).adytum)
    if (open !== screen.dataset.open) {
      screen.dataset.open = open
      paint()
    }
  })

  return () => unsub()
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c])
}
