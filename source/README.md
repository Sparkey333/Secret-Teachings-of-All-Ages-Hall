# Seed Source

This directory is the **seed energy** of the whole project: every chamber, trial and
visualization in the dashboard is keyed to the structure of one book.

## The book

**The Secret Teachings of All Ages: An Encyclopedic Outline of Masonic, Hermetic,
Qabbalistic and Rosicrucian Symbolical Philosophy**
Manly P. Hall, 1928. Illustrations by J. Augustus Knapp.

Published 1928, this edition is in the public domain in the United States.

## Dropping the PDF in

Place the file here as:

```
source/secret-teachings-of-all-ages.pdf
```

Then run:

```bash
npm run ingest
```

That extracts the full text, splits it on the 46 canonical chapter headings, and
writes one JSON file per chapter into `data/corpus/`, plus a `data/corpus/index.json`
manifest. The reader in the dashboard picks those up automatically on next load —
no code change needed.

The PDF itself and the generated `data/corpus/` are gitignored (large binaries and
derived artifacts). The *structure* — `data/codex.json` — is committed, so the app
runs fully with or without the PDF present.

## Two content tiers

| Tier | Source | Committed | Always available |
|---|---|---|---|
| **Structure + synopsis** | `data/codex.json` (authored) | yes | yes |
| **Full chapter text** | `data/corpus/*.json` (extracted from PDF) | no | only after `npm run ingest` |

The app degrades gracefully: without the corpus it runs in *Synopsis* mode and says
so in the reader. With the corpus it unlocks *Full Text* mode.
