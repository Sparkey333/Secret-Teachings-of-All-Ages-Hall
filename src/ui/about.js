/**
 * About: what the seed is, how the app is built, and how to reset progression.
 */

import { el, clear, fmtMinutes } from './dom.js'
import { codex, stats, hasCorpus, corpusIndex } from '../core/codex.js'
import * as state from '../core/state.js'
import { ROUTES, go, toast } from './shell.js'
import { buildVisual } from '../three/visuals/index.js'
import { ARCHETYPES } from '../three/visuals/index.js'

export function renderAbout(host, engine) {
  clear(host)

  engine.mount(
    buildVisual({
      n: 0,
      visual: { archetype: 'cipher', mode: 'bilateral', palette: 'bone', seed: 1928 },
    }),
  )
  engine.setViewOffset(0)

  const screen = el('div', { class: 'screen screen--panel' })
  const w = codex.work

  screen.append(
    el('p', { class: 'eyebrow', text: 'About' }),
    el('h1', { class: 'display', text: 'The seed and the structure' }),

    el('h2', { class: 'section', text: 'The source' }),
    el('div', { class: 'prose', style: { maxWidth: '68ch' } }, [
      el('p', {
        html:
          `<em>${w.title}: ${w.subtitle}</em> — ${w.author}, ${w.year}. ` +
          `Illustrations by ${w.illustrator}. ${w.rights}`,
      }),
      el('p', {
        html:
          `Every chamber, trial and visualization in this app is keyed to the structure of that ` +
          `one book. The committed dataset <code>data/codex.json</code> carries the ${w.chapterCount} ` +
          `chapters, their spheres, synopses, concepts, symbols, figures, visual archetypes and trials. ` +
          `The full chapter text is <em>derived</em> — drop the PDF at ` +
          `<code>source/secret-teachings-of-all-ages.pdf</code> and run <code>npm run ingest</code>.`,
      }),
      el('p', {
        html:
          `Chapter synopses and trial questions here are original editorial summaries written for ` +
          `this curriculum, not extracts from Hall's text. Ingesting the PDF is what supplies his ` +
          `own words, under Full Text mode in each reader.`,
      }),
    ]),

    el('h2', { class: 'section', text: 'Corpus status' }),
    el('div', { id: 'corpus-status', class: 'reader__note', style: { maxWidth: '68ch' } }, [
      hasCorpus() ? 'Checking the ingested corpus…' : 'Synopsis mode — the seed PDF has not been ingested.',
    ]),

    el('h2', { class: 'section', text: 'How progression works' }),
    el('ul', { class: 'list', style: { maxWidth: '68ch' } }, [
      el('li', { html: `<b>Attune</b> a gate by reading its chamber — ${state.AWARD.attune} lumen.` }),
      el('li', { html: `<b>Seal</b> it by answering every trial question correctly — ${state.AWARD.seal} lumen.` }),
      el('li', { html: `A gate with both is <b>complete</b>. Complete every gate in a sphere to win its <b>Key</b>.` }),
      el('li', { html: `All eight Keys open the <b>Adytum</b>, which issues the certificate.` }),
      el('li', { html: `Progress is stored in this browser only (<code>localStorage</code>). Nothing is uploaded.` }),
    ]),

    el('h2', { class: 'section', text: 'By the numbers' }),
    el('div', { class: 'tags', style: { maxWidth: '68ch' } }, [
      el('span', { class: 'tag', text: `${stats.chapters} chapters` }),
      el('span', { class: 'tag', text: `${codex.spheres.length} spheres` }),
      el('span', { class: 'tag', text: `${stats.questions} trial questions` }),
      el('span', { class: 'tag', text: `${Object.keys(ARCHETYPES).length} 3D archetypes` }),
      el('span', { class: 'tag', text: `${fmtMinutes(stats.minutes)} of reading` }),
      el('span', { class: 'tag', text: `${state.RANKS.length} ranks` }),
    ]),

    el('h2', { class: 'section', text: 'Controls' }),
    el('ul', { class: 'list', style: { maxWidth: '68ch' } }, [
      el('li', { text: 'Move the pointer to shift the view; every scene responds to it.' }),
      el('li', { text: 'On the Codex map, hover a gate node to name it and click to enter.' }),
      el('li', { html: `Inside a chamber: <b>←</b> and <b>→</b> move between gates, <b>Esc</b> returns to the map.` }),
    ]),

    el('hr', { class: 'rule' }),

    el('h2', { class: 'section', text: 'Your progression' }),
    el('p', {
      style: { color: 'var(--vellum-dim)', fontSize: '.9rem', lineHeight: '1.6', maxWidth: '68ch', margin: '0 0 1rem' },
      html:
        `Progress lives in this browser's <code>localStorage</code> and nowhere else — it does not ` +
        `follow you to another browser, another machine, or a private window. Export it to carry it across.`,
    }),

    el('div', { class: 'btn-row', style: { marginTop: 0 } }, [
      el('button', { class: 'btn', onClick: doExport }, 'Export progress'),
      el('button', { class: 'btn', onClick: () => fileInput.click() }, 'Import progress'),
      el(
        'button',
        {
          class: 'btn btn--ghost',
          onClick: () => {
            if (confirm('Reset all progression? Every attunement and seal will be cleared.')) {
              state.reset()
              toast('Reset', 'Progression cleared.')
              go(ROUTES.dashboard)
            }
          },
        },
        'Reset progression',
      ),
    ]),

    el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn btn--ghost', onClick: () => go(ROUTES.dashboard) }, '← Return to the Codex'),
    ]),
  )

  const fileInput = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    style: { display: 'none' },
  })
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const res = state.importProgress(parsed)
      if (res.ok) {
        toast('Imported', `${res.chapters} chapter records restored.`, 'seal')
        go(ROUTES.dashboard)
      } else {
        toast('Import failed', res.reason)
      }
    } catch (err) {
      toast('Import failed', 'That file is not valid JSON.')
    }
    fileInput.value = ''
  })
  screen.append(fileInput)

  function doExport() {
    const payload = state.exportProgress()
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const stamp = new Date().toISOString().slice(0, 10)
    const a = el('a', { href: url, download: `codex-progress-${stamp}.json` })
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Exported', 'Progress saved as JSON.')
  }

  host.append(screen)

  // Fill in real corpus numbers when a manifest exists.
  corpusIndex().then((idx) => {
    const node = screen.querySelector('#corpus-status')
    if (!node) return
    if (!idx) {
      node.innerHTML =
        `<b>Synopsis mode.</b> No ingested corpus found. Place the PDF at ` +
        `<code>source/secret-teachings-of-all-ages.pdf</code> and run <code>npm run ingest</code> ` +
        `to unlock Full Text mode in every reader.`
      return
    }
    const words = (idx.chapters ?? []).reduce((a, c) => a + (c.words || 0), 0)
    node.innerHTML =
      `<b>Full Text mode.</b> Ingested from <code>${idx.source}</code> — ${idx.pages} pages, ` +
      `${idx.matched}/${idx.total} chapters located, ${words.toLocaleString()} words extracted ` +
      `on ${new Date(idx.generated).toLocaleDateString()}.`
  })

  return () => {}
}
