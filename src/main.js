/**
 * Bootstrap. Creates the engine, mounts the chrome, and drives the router.
 */

import './styles/app.css'
import { Engine } from './three/engine.js'
import { buildShell, parseRoute, setToastHost, ROUTES, go } from './ui/shell.js'
import { renderDashboard } from './ui/dashboard.js'
import { renderChamber } from './ui/chamber.js'
import { renderAdytum } from './ui/certificate.js'
import { renderAbout } from './ui/about.js'
import { renderLexicon } from './ui/lexicon.js'
import { renderGrandTrial } from './ui/grand.js'
import { installPalette } from './ui/palette.js'
import { clear, el } from './ui/dom.js'
import { subscribe } from './core/state.js'

const appRoot = document.getElementById('app')
const canvas = document.getElementById('stage')
const boot = document.getElementById('boot')

function fatal(message, detail) {
  boot.classList.remove('boot--gone')
  boot.hidden = false
  clear(boot).append(
    el('div', { class: 'boot__mark', style: { animation: 'none' }, text: '⚠' }),
    el('div', { class: 'boot__title', text: message }),
    el('div', {
      class: 'boot__note',
      style: { maxWidth: '38ch', textAlign: 'center', lineHeight: '1.7', letterSpacing: '.06em' },
      text: detail,
    }),
  )
}

let engine
try {
  engine = new Engine(canvas)
} catch (err) {
  fatal(
    'WebGL unavailable',
    'This codex renders in 3D and needs a WebGL-capable browser. ' +
      (err?.message ? `(${err.message})` : ''),
  )
  throw err
}

const shell = buildShell(appRoot)
setToastHost(shell.toasts)
appRoot.hidden = false

let teardown = () => {}

function route() {
  teardown()
  teardown = () => {}
  const r = parseRoute()

  try {
    if (r.name === 'gate') teardown = renderChamber(shell.view, engine, r.id) ?? (() => {})
    else if (r.name === 'lexicon') teardown = renderLexicon(shell.view, engine) ?? (() => {})
    else if (r.name === 'grand') teardown = renderGrandTrial(shell.view, engine) ?? (() => {})
    else if (r.name === 'adytum') teardown = renderAdytum(shell.view, engine) ?? (() => {})
    else if (r.name === 'about') teardown = renderAbout(shell.view, engine) ?? (() => {})
    else teardown = renderDashboard(shell.view, engine) ?? (() => {})
  } catch (err) {
    console.error('[codex] route failed', err)
    if (r.name !== 'dashboard') {
      go(ROUTES.dashboard)
      return
    }
    throw err
  }

  shell.syncChrome()
  shell.view.scrollTop = 0
}

window.addEventListener('hashchange', route)
// The rail meter and HUD track progression, so they refresh on every change,
// not only on navigation.
subscribe(() => shell.syncChrome())

const palette = installPalette()
window.addEventListener('codex:palette', () => palette.show())

route()

// Reveal once the first frame is on screen.
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    boot.classList.add('boot--gone')
    setTimeout(() => (boot.hidden = true), 800)
  }),
)

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    teardown()
    engine.destroy()
  })
}
