/**
 * Archetype registry.
 *
 * Every chapter names an archetype in `codex.json`; this maps that name to a
 * builder. A missing archetype falls back to the orrery rather than throwing,
 * so adding chapters can never break the app.
 */

import * as cosmic from './cosmic.js'
import * as formal from './formal.js'
import * as matter from './matter.js'
import { palette, rng } from '../palette.js'

export const ARCHETYPES = {
  // cosmic
  orrery: cosmic.orrery,
  rings: cosmic.rings,
  zodiac: cosmic.zodiac,
  sunburst: cosmic.sunburst,
  veil: cosmic.veil,
  pyramid: cosmic.pyramid,
  caduceus: cosmic.caduceus,
  // formal
  platonics: formal.platonics,
  monochord: formal.monochord,
  vitruvian: formal.vitruvian,
  pillars: formal.pillars,
  sephiroth: formal.sephiroth,
  tarot: formal.tarot,
  cipher: formal.cipher,
  // matter
  glyphfield: matter.glyphfield,
  herbarium: matter.herbarium,
  lattice: matter.lattice,
  elements: matter.elements,
  alembic: matter.alembic,
  seals: matter.seals,
  rosecross: matter.rosecross,
  cross: matter.cross,
  crescent: matter.crescent,
}

export function buildVisual(chapter) {
  const params = chapter.visual ?? { archetype: 'orrery', palette: 'gold', seed: chapter.n }
  const make = ARCHETYPES[params.archetype] ?? ARCHETYPES.orrery
  const pal = palette(params.palette)
  const built = make({ pal, rand: rng(params.seed ?? chapter.n * 97), params, chapter })
  return { light: pal.key, ...built }
}
