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

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # → dist/, relative base, deployable anywhere
npm run preview
```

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
constructed and stepped, runs a full trial, drives progression to the certificate, and fails on
any console error or layout overflow.

## How it is put together

```
data/codex.json          the dissected book — 46 chapters, 8 spheres, 92 trial questions
source/                  drop-zone for the seed PDF
scripts/
  ingest-pdf.mjs         PDF → per-chapter JSON (layout-aware paragraph recovery)
  make-fixture-pdf.mjs   synthetic stand-in PDF for testing the pipeline
  verify-codex.mjs       dataset integrity
  test-ingest.mjs        pipeline test
  smoke.mjs              headless browser test
src/
  core/state.js          progression: attunement, seals, keys, ranks, verification code
  core/codex.js          data access; optional corpus loading
  three/engine.js        one renderer, one camera, one loop
  three/builders.js      shared geometry vocabulary every scene is assembled from
  three/codexOrrery.js   the navigable armillary map on the dashboard
  three/visuals/         23 procedural archetypes (cosmic · formal · matter)
  ui/                    dashboard, chamber, certificate, about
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

The visual and content layers are complete: all 46 chambers, all 23 archetypes, the full trial
system, progression, and the certificate. The deeper gamified layer — per-chapter mini-games
beyond the trials — is the next stage, which is why every archetype is already parameterised
rather than hard-coded.

## Licence

Code: see [LICENSE](LICENSE). *The Secret Teachings of All Ages* (Hall, 1928) is public domain in
the United States; the PDF is not distributed with this repository.
