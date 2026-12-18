/**
 * The dashboard: the Codex Orrery in 3D behind, the sphere/gate index in front.
 */

import { el, clear, fmtMinutes } from './dom.js'
import { codex, sphereChapters, stats, hasCorpus } from '../core/codex.js'
import * as state from '../core/state.js'
import { ROUTES, go } from './shell.js'
import { buildCodexOrrery } from '../three/codexOrrery.js'

const SPHERE_VAR = {
  threshold: 'var(--sp-threshold)',
  solar: 'var(--sp-solar)',
  harmony: 'var(--sp-harmony)',
  nature: 'var(--sp-nature)',
  elemental: 'var(--sp-elemental)',
  tree: 'var(--sp-tree)',
  rosecross: 'var(--sp-rosecross)',
  hidden: 'var(--sp-hidden)',
}

export function renderDashboard(host, engine) {
  clear(host)

  /* ---------------------------------------------------------- 3D scene */
  const orrery = buildCodexOrrery(codex, state, {})
  engine.mount(orrery)
  engine.setViewOffset(0)

  const syncOrrery = () =>
    orrery.sync({ chapter: state.chapterState, keys: state.keysFor(codex) })
  syncOrrery()

  // Pointer interaction on the canvas: hover highlights, click opens a gate.
  const canvas = engine.canvas
  const pointer = { x: 0, y: 0 }
  let downAt = null

  const onMove = (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
    const hit = orrery.hoverAt(pointer, engine.camera)
    canvas.style.cursor = hit ? 'pointer' : ''
    if (hit) showHint(hit.userData.chapter)
    else hideHint()
  }
  const onDown = (e) => (downAt = { x: e.clientX, y: e.clientY })
  const onUp = (e) => {
    if (!downAt) return
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y)
    downAt = null
    if (moved > 6) return
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
    const chapter = orrery.pickAt(pointer, engine.camera)
    if (chapter) go(ROUTES.gate(chapter.id))
  }

  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)

  /* --------------------------------------------------------- hover hint */
  const hint = el('div', {
    class: 'toast',
    style: {
      position: 'fixed',
      left: '50%',
      bottom: '1.4rem',
      transform: 'translateX(-50%)',
      zIndex: '30',
      display: 'none',
      textAlign: 'center',
      pointerEvents: 'none',
    },
  })
  document.body.append(hint)
  function showHint(chapter) {
    const s = state.chapterState(chapter.id)
    const badge = s.read && s.passed ? 'Sealed' : s.read ? 'Attuned' : 'Unopened'
    hint.innerHTML = `<div class="toast__k">Gate ${chapter.n} · ${badge}</div><div class="toast__v">${chapter.short}</div>`
    hint.style.display = 'block'
  }
  function hideHint() {
    hint.style.display = 'none'
  }

  /* ------------------------------------------------------------- index */
  const screen = el('div', { class: 'screen screen--clear' })

  const intro = el('div', { style: { maxWidth: '640px', marginTop: '2.2rem' } }, [
    el('p', { class: 'eyebrow', text: 'LightWalker Studios · Symbolic Philosophy' }),
    el('h1', { class: 'display', text: 'The Secret Teachings Codex' }),
    el('p', {
      class: 'lede',
      html:
        `Forty-six chambers drawn from Manly P. Hall's <em>Secret Teachings of All Ages</em> (1928), ` +
        `arranged in eight spheres. Read a chamber to attune it; pass its trial to seal it. ` +
        `Complete a sphere and it yields its Key. Eight Keys open the Adytum.`,
    }),
  ])

  const summary = el('div', { class: 'hud__stat', style: { marginBottom: '1.6rem' } })

  const list = el('div', { class: 'spheres' })

  const toggle = el(
    'button',
    {
      class: 'btn btn--ghost',
      style: { marginBottom: '1.4rem' },
      onClick: () => {
        const open = list.style.display !== 'none'
        list.style.display = open ? 'none' : 'grid'
        toggle.textContent = open ? 'Show the index' : 'Hide the index'
      },
    },
    'Hide the index',
  )

  screen.append(intro, summary, toggle, list)
  host.append(screen)

  function paint() {
    const o = state.overall(codex)
    const r = state.rank()
    summary.innerHTML =
      `<b>${o.complete}</b> of ${o.total} gates complete &nbsp;·&nbsp; ` +
      `<b>${o.read}</b> attuned &nbsp;·&nbsp; <b>${o.sealed}</b> sealed &nbsp;·&nbsp; ` +
      `<b>${o.keysWon}</b> of ${o.keys.length} keys &nbsp;·&nbsp; rank <b>${r.name}</b>` +
      `&nbsp;·&nbsp; ${fmtMinutes(stats.minutes)} of reading &nbsp;·&nbsp; ` +
      `${hasCorpus() ? 'full text loaded' : 'synopsis mode'}`

    clear(list)
    for (const sphere of codex.spheres) {
      const chapters = sphereChapters(sphere.id)
      const done = chapters.filter((c) => state.isComplete(c.id)).length
      const won = done === chapters.length

      const gates = el('div', { class: 'sphere__gates' })
      for (const c of chapters) {
        const s = state.chapterState(c.id)
        const complete = s.read && s.passed
        gates.append(
          el(
            'button',
            {
              class: `gate ${complete ? 'gate--done' : ''}`,
              'data-gate': c.id,
              onClick: () => go(ROUTES.gate(c.id)),
            },
            [
              el('div', { class: 'gate__n', text: `GATE ${String(c.n).padStart(2, '0')}` }),
              el('div', { class: 'gate__t', text: c.short }),
              el('div', { class: 'gate__marks' }, [
                el('span', { class: `pip ${s.read ? 'read' : ''}` }),
                'attune',
                el('span', { class: `pip ${s.passed ? 'on' : ''}`, style: { marginLeft: '.4rem' } }),
                'seal',
                el('span', { style: { marginLeft: 'auto', opacity: '.7' }, text: `${c.minutes}m` }),
              ]),
            ],
          ),
        )
      }

      list.append(
        el('section', { class: 'sphere', style: { '--sphere-color': SPHERE_VAR[sphere.id] } }, [
          el('header', { class: 'sphere__head' }, [
            el('div', { class: 'sphere__glyph', text: sphere.glyph }),
            el('div', {}, [
              el('div', { class: 'sphere__name', text: `${sphere.n}. ${sphere.name}` }),
              el('div', {
                class: 'sphere__meta',
                text: `GATES ${sphere.range[0]}–${sphere.range[1]} · ${done}/${chapters.length} COMPLETE`,
              }),
            ]),
            el('div', { class: `sphere__key ${won ? 'is-won' : ''}` }, [
              won ? '✦ ' + sphere.key : 'Key sealed',
            ]),
          ]),
          el('p', { class: 'sphere__premise', text: sphere.premise }),
          gates,
        ]),
      )
    }
  }

  paint()
  const unsub = state.subscribe(() => {
    paint()
    syncOrrery()
  })

  return () => {
    unsub()
    canvas.removeEventListener('pointermove', onMove)
    canvas.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('pointerup', onUp)
    canvas.style.cursor = ''
    hint.remove()
  }
}
