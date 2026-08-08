/**
 * App chrome: the left rail, the top HUD, the toast stack, and the hash router.
 */

import { el, clear } from './dom.js'
import { codex } from '../core/codex.js'
import * as state from '../core/state.js'

export const ROUTES = {
  dashboard: '#/',
  gate: (id) => `#/gate/${id}`,
  adytum: '#/adytum',
  about: '#/about',
}

export function parseRoute() {
  const h = location.hash || '#/'
  if (h.startsWith('#/gate/')) return { name: 'gate', id: decodeURIComponent(h.slice(7)) }
  if (h === '#/adytum') return { name: 'adytum' }
  if (h === '#/about') return { name: 'about' }
  return { name: 'dashboard' }
}

export function go(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'))
  else location.hash = hash
}

/* ----------------------------------------------------------------- chrome */

export function buildShell(root) {
  const rail = el('nav', { class: 'rail', 'aria-label': 'Codex navigation' })
  const hud = el('div', { class: 'hud' })
  const toasts = el('div', { class: 'toasts', 'aria-live': 'polite' })
  const view = el('div', { class: 'view' })

  const mark = el('div', { class: 'rail__mark', title: 'The Secret Teachings Codex', text: '☉' })

  const btnCodex = railBtn('◈', 'Codex', () => go(ROUTES.dashboard))
  const btnAdytum = railBtn('✥', 'Adytum', () => go(ROUTES.adytum))
  const btnAbout = railBtn('❋', 'About', () => go(ROUTES.about))

  const meter = el('div', { class: 'rail__meter' }, [
    el('span', { text: '' }),
  ])
  const meterValue = el('div', { text: '0' })
  clear(meter).append(meterValue, el('span', { text: 'lumen' }))

  rail.append(mark, btnCodex, btnAdytum, btnAbout, el('div', { class: 'rail__spacer' }), meter)

  const hudTitle = el('div', { class: 'hud__title', text: 'The Secret Teachings of All Ages' })
  const hudStats = el('div', { class: 'hud__stat' })
  hud.append(hudTitle, el('div', { class: 'hud__spacer' }), hudStats)

  root.append(rail, hud, view, toasts)

  function railBtn(glyph, label, onClick) {
    return el(
      'button',
      { class: 'rail__btn', title: label, 'aria-label': label, onClick },
      [glyph, el('small', { text: label.slice(0, 4).toUpperCase() })],
    )
  }

  function syncChrome() {
    const o = state.overall(codex)
    const r = state.rank()
    meterValue.textContent = r.points
    hudStats.innerHTML =
      `<b>${o.complete}</b>/${o.total} gates &nbsp;·&nbsp; ` +
      `<b>${o.keysWon}</b>/${o.keys.length} keys &nbsp;·&nbsp; ` +
      `${r.name}`
    btnAdytum.disabled = false
    const route = parseRoute()
    btnCodex.setAttribute('aria-current', String(route.name === 'dashboard'))
    btnAdytum.setAttribute('aria-current', String(route.name === 'adytum'))
    btnAbout.setAttribute('aria-current', String(route.name === 'about'))
  }

  return { rail, hud, view, toasts, syncChrome }
}

/* ----------------------------------------------------------------- toasts */

let toastHost = null
export function setToastHost(node) {
  toastHost = node
}

export function toast(kicker, message, variant = '') {
  if (!toastHost) return
  const t = el('div', { class: `toast ${variant ? `toast--${variant}` : ''}` }, [
    el('div', { class: 'toast__k', text: kicker }),
    el('div', { class: 'toast__v', text: message }),
  ])
  toastHost.append(t)
  setTimeout(() => {
    t.style.transition = 'opacity .5s, transform .5s'
    t.style.opacity = '0'
    t.style.transform = 'translateX(16px)'
    setTimeout(() => t.remove(), 520)
  }, 3600)
}
