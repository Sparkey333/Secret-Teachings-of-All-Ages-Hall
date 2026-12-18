# The Secret Teachings Codex

An interactive 3D dashboard built on **Manly P. Hall's *The Secret Teachings of All Ages*** (1928) —
forty-six chambers, eight spheres, ninety-two trials, and a certificate at the end.

A **LightWalker Studios** training experience.

---

## What this is

The book is the seed. Every chapter of Hall's encyclopedic outline becomes a **Gate**: a chamber
with its own procedurally generated Three.js visualization, an editorial synopsis, its key
concepts, symbols and figures, the reading itself, and a trial that seals it.

- **Read** a chamber to *attune* it.
- **Pass** its trial — every question correct — to *seal* it.
- A gate with both is **complete**. Complete every gate in a sphere to win its **Key**.
- All eight Keys open the **Adytum**, which issues the certificate of completed training.

Progress is stored in the browser (`localStorage`). Nothing is uploaded anywhere.

## The eight spheres

| # | Sphere | Gates | Key |
|---|---|---|---|
| 1 | The Threshold | 1–4 | The Key of Silence |
| 2 | The Solar Gate | 5–10 | The Key of Light |
| 3 | Number and Harmony | 11–16 | The Key of Proportion |
| 4 | The Book of Nature | 17–20 | The Key of Signatures |
| 5 | The Elemental Arts | 21–23 | The Key of Compulsion |
| 6 | The Tree of Life | 24–29 | The Key of Emanation |
| 7 | The Rose Cross and the Great Work | 30–37 | The Key of Transmutation |
| 8 | The Hidden Hand | 38–46 | The Key of Continuance |

## Running it

**The quickest way — no install at all.** Grab `dist-single/index.html` and open it. One
self-contained file (~740 KB), everything inlined, no server and no network. It runs from
`file://` by double-clicking, and it is verified to do so by the test suite.

To build it yourself:

```bash
npm install
npm run build:single   # → dist-single/index.html
```

For development, or the ordinary multi-file bundle:

```bash
npm run dev            # http://localhost:5173
npm run build          # → dist/
npm run preview
```

## What's in it

**46 chambers.** Each has its own procedurally generated Three.js scene, an editorial synopsis,
its key concepts, symbols and figures, the reading, and a trial.

**138 trial questions** — three per chamber, each with an explanation revealed after you answer.

**The Lexicon.** Every symbol, figure and concept in the book, indexed and cross-linked to the
chambers it appears in. It is derived from the codex at load, so it can never drift out of step
with the chapters. The interesting view is *Recurring*: 23 motifs that surface in more than one
chamber — Paracelsus in eight, Robert Fludd in six, Francis Bacon in four.

**Search everywhere.** `Ctrl`/`Cmd`+`K` or `/` opens a command palette over the whole codex —
chambers, symbols, figures, concepts and destinations. Arrows move, Enter opens, Escape closes.

**The Grand Trial.** A 24-question examination sampled evenly across all eight spheres from the
full bank of 138, drawn fresh each attempt. 75% passes, 92% earns distinction, and distinction is
recorded on the certificate. It unlocks once you hold all eight Keys.

**Portable progress.** Progression lives in `localStorage`, which does not follow you between
browsers — so About has export and import as JSON.

## Controls

- Move the pointer to shift any scene; the veil in *Isis* parts where you point.
- `Ctrl`/`Cmd`+`K` or `/` — search anything.
- On the Codex map, hover a gate node to name it, click to enter.
- In a chamber: `←` / `→` move between gates, `Esc` returns to the map.

## Seeding the full text

The app ships fully playable without the PDF, in **Synopsis mode**. To unlock **Full Text mode**
in every chamber's reader:

```bash
# 1. drop the book in
cp your-copy.pdf source/secret-teachings-of-all-ages.pdf

# 2. extract it
npm run ingest
```

That extracts the text page by page, locates the 46 canonical chapter headings, reconstructs
paragraphs from the page layout (indentation, leading, line geometry), strips running headers and
page numbers, and writes one JSON file per chapter into `data/corpus/`. The reader picks them up
on the next load — no code change needed.

The PDF and `data/corpus/` are gitignored: one is a large binary, the other is derived.
`data/codex.json` — the structure — is committed, which is why the app always runs.

> **On the text.** *The Secret Teachings of All Ages* was published in 1928 and is in the public
> domain in the United States. The synopses and trial questions in `data/codex.json` are original
> editorial writing for this curriculum, not extracts from Hall. Ingesting the PDF is what supplies
> his own words.

## Tests

```bash
npm test              # everything below, in order
npm run verify        # structural checks on data/codex.json
npm run test:ingest   # generates a fixture PDF, runs the real ingest, asserts the corpus
npm run smoke         # builds, then drives the app in headless Chromium
```

The smoke test opens all 46 chambers so every one of the 23 3D archetypes is actually
constructed and stepped, exercises the Lexicon, the command palette, a chapter trial and the
full 24-question Grand Trial, drives progression to the certificate, and round-trips an export.
It fails on any console error or layout overflow. `npm test` runs it twice — once against the
bundled build and once against the single-file build, so the standalone HTML is never shipped
untested.

## How it is put together

```
data/codex.json          the dissected book — 46 chapters, 8 spheres, 138 trial questions
source/                  drop-zone for the seed PDF
scripts/
  ingest-pdf.mjs         PDF → per-chapter JSON (layout-aware paragraph recovery)
  make-fixture-pdf.mjs   synthetic stand-in PDF for testing the pipeline
  verify-codex.mjs       dataset integrity
  test-ingest.mjs        pipeline test
  smoke.mjs              headless browser test (both builds)
src/
  core/state.js          progression: attunement, seals, keys, ranks, Grand Trial, export/import
  core/codex.js          data access; optional corpus loading
  core/lexicon.js        derived index + the search engine
  three/engine.js        one renderer, one camera, one loop
  three/builders.js      shared geometry vocabulary every scene is assembled from
  three/codexOrrery.js   the navigable armillary map on the dashboard
  three/visuals/         23 procedural archetypes (cosmic · formal · matter)
  ui/                    dashboard, chamber, lexicon, palette, grand trial, certificate, about
```

**No external assets.** Every visual is procedural geometry plus Unicode glyphs rendered to canvas
textures, so the whole thing is self-contained and there are no fonts, models or images to fetch.

### The 23 archetypes

`orrery` · `rings` · `zodiac` · `sunburst` · `veil` · `pyramid` · `caduceus` · `platonics` ·
`monochord` · `vitruvian` · `pillars` · `sephiroth` · `tarot` · `cipher` · `glyphfield` ·
`herbarium` · `lattice` · `elements` · `alembic` · `seals` · `rosecross` · `cross` · `crescent`

Each takes a mode, palette and seed from its chapter, so two chapters sharing an archetype still
render differently — and deterministically, the same on every reload.

## Controls

- Move the pointer to shift any scene; the veil in *Isis* parts where you point.
- On the Codex map, hover a gate node to name it, click to enter.
- In a chamber: **←** / **→** move between gates, **Esc** returns to the map.

## Status

The visual and content layers are complete: all 46 chambers, all 23 archetypes, 138 trial
questions, the Lexicon, search, the Grand Trial, progression and the certificate — plus a
standalone single-file build. The remaining stage is the Knapp plate imagery: the 1928 edition
carries 54 full-page colour plates, and extracting them from the seed PDF is the next step,
which is why `data/codex.json` already carries a `plate` field on every chapter.

## Licence

Code: see [LICENSE](LICENSE). *The Secret Teachings of All Ages* (Hall, 1928) is public domain in
the United States; the PDF is not distributed with this repository.
