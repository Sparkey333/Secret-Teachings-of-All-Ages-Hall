/**
 * Formal archetypes — number, proportion, structure, cipher.
 * platonics · monochord · vitruvian · pillars · sephiroth · tarot · cipher
 */

import * as THREE from 'three'
import { band, chordWeb, driftMotes, edges, glyph, motes, node, polygonLine, ringLine, segment, shell } from '../builders.js'

const TAU = Math.PI * 2

/* ------------------------------------------------------------- platonics */

const SOLIDS = [
  { make: () => new THREE.TetrahedronGeometry(1.25), label: '🜂' },
  { make: () => new THREE.BoxGeometry(1.85, 1.85, 1.85), label: '🜃' },
  { make: () => new THREE.OctahedronGeometry(1.35), label: '🜁' },
  { make: () => new THREE.IcosahedronGeometry(1.3), label: '🜄' },
  { make: () => new THREE.DodecahedronGeometry(1.35), label: '🜀' },
]

export function platonics({ pal, params }) {
  const group = new THREE.Group()
  const decad = params.mode === 'decad'

  const orbit = new THREE.Group()
  const solids = []
  SOLIDS.forEach((def, i) => {
    const holder = new THREE.Group()
    const a = (i / SOLIDS.length) * TAU
    holder.position.set(Math.cos(a) * 4.6, Math.sin(a) * 4.6 * 0.55, Math.sin(a) * 1.6)

    const geo = def.make()
    const body = shell(geo, pal.key, 0.16)
    const wire = edges(geo, i === 4 ? pal.glow : pal.accent, 0.85)
    holder.add(body, wire)

    const mark = glyph(def.label, 0.6, `#${new THREE.Color(pal.glow).getHexString()}`, 0.75)
    mark.position.y = -1.85
    holder.add(mark)

    holder.userData.spin = 0.2 + i * 0.07
    solids.push(holder)
    orbit.add(holder)
  })
  group.add(orbit)

  // The tetractys at the centre: ten points in four rows.
  const tetractys = new THREE.Group()
  const beads = []
  let k = 0
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      const b = node(0.13, k === 0 ? pal.glow : pal.accent, { glow: 2.1, halo: 3.4 })
      b.position.set((col - row / 2) * 0.62, 0.95 - row * 0.62, 0)
      b.userData.i = k++
      beads.push(b)
      tetractys.add(b)
    }
  }
  if (decad) {
    tetractys.add(chordWeb(1.55, 10, pal.deep, { opacity: 0.16 }))
  }
  tetractys.add(polygonLine(1.5, 3, pal.key, { opacity: 0.42, rotation: Math.PI / 2 }))
  group.add(tetractys)

  const dust = motes(330, 10, pal.key, { seed: params.seed, size: 0.048, opacity: 0.36 })
  group.add(dust)

  return {
    group,
    distance: 16,
    update(t) {
      orbit.rotation.y = t * 0.14
      solids.forEach((s, i) => {
        s.rotation.x = t * s.userData.spin
        s.rotation.y = t * s.userData.spin * 0.7
        s.position.z = Math.sin(t * 0.4 + i) * 1.4
      })
      beads.forEach((b) => {
        const p = 0.5 + 0.5 * Math.sin(t * 1.5 - b.userData.i * 0.42)
        b.scale.setScalar(0.8 + p * 0.5)
      })
      tetractys.rotation.z = Math.sin(t * 0.2) * 0.08
      driftMotes(dust, t, 0.16, 0.28)
    },
  }
}

/* ------------------------------------------------------------- monochord */

const RATIOS = [
  { r: 1, name: 'unison' },
  { r: 2 / 1, name: 'octave' },
  { r: 3 / 2, name: 'fifth' },
  { r: 4 / 3, name: 'fourth' },
  { r: 5 / 4, name: 'third' },
  { r: 9 / 8, name: 'tone' },
]

export function monochord({ pal, params }) {
  const group = new THREE.Group()
  const spheres = params.mode === 'spheres'

  // The string, rendered as a deformable line.
  const SEG = 180
  const LEN = 9.6
  const base = []
  for (let i = 0; i <= SEG; i++) base.push(new THREE.Vector3((i / SEG - 0.5) * LEN, 0, 0))
  const stringGeo = new THREE.BufferGeometry().setFromPoints(base)
  const string = new THREE.Line(
    stringGeo,
    new THREE.LineBasicMaterial({ color: pal.glow, transparent: true, opacity: 0.95 }),
  )
  group.add(string)

  // Bridges at each harmonic node.
  const nodesGroup = new THREE.Group()
  for (let h = 1; h <= 6; h++) {
    for (let m = 1; m < h; m++) {
      const x = (m / h - 0.5) * LEN
      const n = node(0.055, pal.accent, { glow: 1.4, halo: 2.4 })
      n.position.set(x, 0, 0)
      nodesGroup.add(n)
    }
  }
  group.add(nodesGroup)

  // The Lambdoma-style ratio ladder above the string.
  const ladder = new THREE.Group()
  RATIOS.forEach((ratio, i) => {
    const y = 1.3 + i * 0.62
    const w = LEN / ratio.r
    const bar = segment(new THREE.Vector3(-w / 2, y, 0), new THREE.Vector3(w / 2, y, 0), pal.key, 0.5)
    bar.userData.i = i
    ladder.add(bar)
    const dot = node(0.07, pal.glow, { glow: 1.6, halo: 2.6 })
    dot.position.set(w / 2, y, 0)
    dot.userData.i = i
    ladder.add(dot)
  })
  group.add(ladder)

  // Seven colour/tone correspondences below.
  const spectrum = new THREE.Group()
  const HUES = [0.0, 0.08, 0.15, 0.33, 0.55, 0.68, 0.8]
  HUES.forEach((h, i) => {
    const c = new THREE.Color().setHSL(h, 0.65, 0.6)
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.34),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.72 }),
    )
    bar.position.set((i - 3) * 1.28, -2.5, 0)
    bar.userData.i = i
    spectrum.add(bar)
  })
  group.add(spectrum)

  // In "spheres" mode the planets ride above, spaced by the same ratios.
  const planets = new THREE.Group()
  if (spheres) {
    for (let i = 0; i < 7; i++) {
      const p = node(0.16, pal.accent, { glow: 2, halo: 3.4 })
      p.position.set((i - 3) * 1.4, 5.6, 0)
      p.userData.i = i
      planets.add(p)
      const halo = ringLine(0.34 + i * 0.05, pal.deep, { opacity: 0.4 })
      halo.position.set((i - 3) * 1.4, 5.6, 0)
      planets.add(halo)
    }
    group.add(planets)
  }

  const dust = motes(300, 10, pal.key, { seed: params.seed, size: 0.045, opacity: 0.33 })
  group.add(dust)

  return {
    group,
    distance: 17,
    update(t) {
      // Superpose the first four harmonics on the string.
      const attr = stringGeo.getAttribute('position')
      for (let i = 0; i <= SEG; i++) {
        const f = i / SEG
        let y = 0
        for (let h = 1; h <= 4; h++) {
          y += (Math.sin(f * Math.PI * h) * Math.sin(t * (1.1 + h * 0.55))) / h
        }
        attr.array[i * 3 + 1] = y * 0.55
      }
      attr.needsUpdate = true

      ladder.children.forEach((c) => {
        const p = 0.5 + 0.5 * Math.sin(t * 1.2 - c.userData.i * 0.7)
        if (c.material) c.material.opacity = 0.24 + p * 0.6
      })
      spectrum.children.forEach((b) => {
        b.scale.y = 0.7 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 - b.userData.i * 0.55))
      })
      planets.children.forEach((p) => {
        if (p.userData.i !== undefined) p.position.y = 5.6 + Math.sin(t * 0.8 + p.userData.i) * 0.2
      })
      driftMotes(dust, t, 0.14, 0.26)
    },
  }
}

/* ------------------------------------------------------------- vitruvian */

export function vitruvian({ pal, params }) {
  const group = new THREE.Group()

  group.add(ringLine(4.0, pal.key, { opacity: 0.75 }))
  group.add(polygonLine(3.95, 4, pal.accent, { opacity: 0.6, rotation: Math.PI / 4 }))
  group.add(ringLine(4.55, pal.deep, { opacity: 0.35 }))

  // Skeleton of the figure as a joint graph.
  const J = {
    head: new THREE.Vector3(0, 3.0, 0),
    neck: new THREE.Vector3(0, 2.25, 0),
    heart: new THREE.Vector3(0, 1.25, 0),
    hips: new THREE.Vector3(0, 0, 0),
    lh: new THREE.Vector3(-3.75, 2.1, 0),
    rh: new THREE.Vector3(3.75, 2.1, 0),
    lf: new THREE.Vector3(-1.15, -3.5, 0),
    rf: new THREE.Vector3(1.15, -3.5, 0),
    le: new THREE.Vector3(-1.95, 2.2, 0),
    re: new THREE.Vector3(1.95, 2.2, 0),
    lk: new THREE.Vector3(-0.75, -1.75, 0),
    rk: new THREE.Vector3(0.75, -1.75, 0),
  }
  const BONES = [
    ['head', 'neck'], ['neck', 'heart'], ['heart', 'hips'],
    ['neck', 'le'], ['le', 'lh'], ['neck', 're'], ['re', 'rh'],
    ['hips', 'lk'], ['lk', 'lf'], ['hips', 'rk'], ['rk', 'rf'],
  ]
  const figure = new THREE.Group()
  for (const [a, b] of BONES) figure.add(segment(J[a], J[b], pal.glow, 0.68))
  group.add(figure)

  // Planetary centres on the body.
  const centres = new THREE.Group()
  const CENTRES = [
    ['head', '☉'], ['neck', '☿'], ['heart', '♀'], ['hips', '♂'],
    ['lh', '♃'], ['rh', '♄'], ['lf', '☾'], ['rf', '⊕'],
  ]
  CENTRES.forEach(([key, g], i) => {
    const n = node(0.11, pal.accent, { glow: 2, halo: 3.2 })
    n.position.copy(J[key])
    n.userData.i = i
    centres.add(n)
    const mark = glyph(g, 0.42, `#${new THREE.Color(pal.glow).getHexString()}`, 0.7)
    mark.position.copy(J[key]).add(new THREE.Vector3(0.36, 0.28, 0.2))
    centres.add(mark)
  })
  group.add(centres)

  // Proportion arcs: the golden divisions of the standing figure.
  for (const r of [1.25, 2.02, 3.27]) {
    const arc = ringLine(r, pal.deep, { opacity: 0.34 })
    group.add(arc)
  }

  const dust = motes(280, 9, pal.key, { seed: params.seed, size: 0.045, opacity: 0.32 })
  group.add(dust)

  return {
    group,
    distance: 15,
    update(t) {
      group.rotation.y = Math.sin(t * 0.18) * 0.3
      centres.children.forEach((c) => {
        if (c.userData.i === undefined) return
        c.scale.setScalar(1 + Math.sin(t * 1.5 - c.userData.i * 0.5) * 0.35)
      })
      figure.children.forEach((b, i) => {
        b.material.opacity = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.3))
      })
      driftMotes(dust, t, 0.14, 0.24)
    },
  }
}

/* --------------------------------------------------------------- pillars */

export function pillars({ pal, rand, params }) {
  const group = new THREE.Group()
  const lodge = params.mode === 'lodge'

  // Checkered pavement.
  const floor = new THREE.Group()
  const N = 8
  for (let x = 0; x < N; x++) {
    for (let z = 0; z < N; z++) {
      const dark = (x + z) % 2 === 0
      const tile = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.98),
        new THREE.MeshStandardMaterial({
          color: dark ? 0x0c0a14 : pal.accent,
          roughness: 0.75,
          metalness: 0.2,
          transparent: true,
          opacity: dark ? 0.9 : 0.34,
        }),
      )
      tile.rotation.x = -Math.PI / 2
      tile.position.set(x - N / 2 + 0.5, -3.2, z - N / 2 + 0.5)
      floor.add(tile)
    }
  }
  group.add(floor)

  // Jachin and Boaz.
  const cols = []
  for (let s = 0; s < 2; s++) {
    const sign = s ? 1 : -1
    const col = new THREE.Group()
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 5.4, 28),
      new THREE.MeshStandardMaterial({
        color: pal.key,
        metalness: 0.8,
        roughness: 0.32,
        emissive: pal.key,
        emissiveIntensity: 0.16,
      }),
    )
    col.add(shaft)
    for (let f = 0; f < 9; f++) {
      const fl = ringLine(0.47, pal.deep, { opacity: 0.3 })
      fl.rotation.x = Math.PI / 2
      fl.position.y = -2.4 + f * 0.6
      col.add(fl)
    }
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 26, 20),
      new THREE.MeshStandardMaterial({
        color: s ? pal.glow : pal.accent,
        emissive: s ? pal.glow : pal.accent,
        emissiveIntensity: 0.7,
        metalness: 0.6,
        roughness: 0.3,
      }),
    )
    globe.position.y = 3.3
    col.add(globe)
    col.position.set(sign * 2.9, 0, 0)
    col.userData.globe = globe
    cols.push(col)
    group.add(col)
  }

  // The letters on the pillars.
  const jachin = glyph('J', 0.7, `#${new THREE.Color(pal.glow).getHexString()}`, 0.8)
  jachin.position.set(2.9, 4.4, 0)
  const boaz = glyph('B', 0.7, `#${new THREE.Color(pal.glow).getHexString()}`, 0.8)
  boaz.position.set(-2.9, 4.4, 0)
  group.add(jachin, boaz)

  // The apex emblem — square and compasses for the lodge, acacia for Hiram.
  const emblem = glyph(lodge ? '📐' : '🜍', 1.5, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9)
  emblem.position.set(0, 1.9, 0)
  group.add(emblem)

  const arch = ringLine(3.35, pal.accent, { opacity: 0.45 })
  arch.position.y = 0.4
  group.add(arch)

  // Blazing star overhead.
  const star = new THREE.Group()
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Math.PI / 2
    star.add(
      segment(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0),
        pal.glow,
        0.7,
      ),
    )
  }
  star.position.set(0, 4.6, -0.5)
  group.add(star)

  const dust = motes(300, 10, pal.key, { seed: params.seed, size: 0.045, opacity: 0.3 })
  group.add(dust)

  return {
    group,
    distance: 16,
    update(t) {
      group.rotation.y = Math.sin(t * 0.15) * 0.36
      cols.forEach((c, i) => {
        c.userData.globe.rotation.y = t * (0.3 + i * 0.1)
        c.userData.globe.material.emissiveIntensity = 0.5 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2))
      })
      star.rotation.z = t * 0.22
      emblem.material.opacity = 0.6 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.1))
      arch.rotation.z = -t * 0.06
      driftMotes(dust, t, 0.12, 0.24)
    },
  }
}

/* ------------------------------------------------------------- sephiroth */

const SEPHIROTH = [
  { n: 'Kether', x: 0, y: 4.5 },
  { n: 'Chokmah', x: 1.55, y: 3.3 },
  { n: 'Binah', x: -1.55, y: 3.3 },
  { n: 'Chesed', x: 1.55, y: 1.5 },
  { n: 'Geburah', x: -1.55, y: 1.5 },
  { n: 'Tiphareth', x: 0, y: 0.3 },
  { n: 'Netzach', x: 1.55, y: -1.2 },
  { n: 'Hod', x: -1.55, y: -1.2 },
  { n: 'Yesod', x: 0, y: -2.4 },
  { n: 'Malkuth', x: 0, y: -4.1 },
]

// The twenty-two connecting paths, by Sephirah index.
const PATHS = [
  [0, 1], [0, 2], [0, 5], [1, 2], [1, 3], [1, 5], [2, 4], [2, 5],
  [3, 4], [3, 5], [3, 6], [4, 5], [4, 7], [5, 6], [5, 7], [5, 8],
  [6, 7], [6, 8], [6, 9], [7, 8], [7, 9], [8, 9],
]

export function sephiroth({ pal, params }) {
  const group = new THREE.Group()
  const mode = params.mode ?? 'tree'

  const pos = SEPHIROTH.map((s) => new THREE.Vector3(s.x * 1.15, s.y * 0.98, 0))

  const pathGroup = new THREE.Group()
  PATHS.forEach(([a, b], i) => {
    const line = segment(pos[a], pos[b], pal.accent, 0.34)
    line.userData.i = i
    pathGroup.add(line)
  })
  group.add(pathGroup)

  const orbs = new THREE.Group()
  pos.forEach((p, i) => {
    const isCrown = i === 0
    const isCentre = i === 5
    const n = node(isCrown || isCentre ? 0.34 : 0.27, isCrown ? pal.glow : isCentre ? pal.accent : pal.key, {
      glow: isCrown ? 2.8 : 1.9,
      halo: 3.6,
    })
    n.position.copy(p)
    n.userData.i = i
    orbs.add(n)
  })
  group.add(orbs)

  // Three pillars.
  const columns = new THREE.Group()
  for (const x of [-1.78, 0, 1.78]) {
    columns.add(
      segment(new THREE.Vector3(x, 4.6, -0.35), new THREE.Vector3(x, -4.3, -0.35), pal.deep, 0.38),
    )
  }
  group.add(columns)

  // Mode-specific overlays.
  const overlay = new THREE.Group()
  if (mode === 'emanation') {
    // Four worlds as nested shells falling from the Ain Soph.
    for (let w = 0; w < 4; w++) {
      const r = 6.6 - w * 1.35
      const ring = ringLine(r, w === 0 ? pal.glow : pal.deep, { opacity: 0.42 - w * 0.06 })
      ring.userData.w = w
      overlay.add(ring)
    }
  } else if (mode === 'letters') {
    // Twenty-two letters riding their paths.
    const HEB = 'אבגדהוזחטיכלמנסעפצקרשת'
    PATHS.forEach(([a, b], i) => {
      const mid = pos[a].clone().add(pos[b]).multiplyScalar(0.5)
      const g = glyph(HEB[i] ?? 'א', 0.36, `#${new THREE.Color(pal.glow).getHexString()}`, 0.68)
      g.position.copy(mid).setZ(0.25)
      overlay.add(g)
    })
  } else if (mode === 'adam') {
    // Adam Kadmon: the Tree read as a standing figure.
    const outline = ringLine(5.9, pal.key, { opacity: 0.28 })
    overlay.add(outline)
    const head = ringLine(1.1, pal.accent, { opacity: 0.4 })
    head.position.y = 4.4
    overlay.add(head)
  } else {
    overlay.add(polygonLine(6.2, 3, pal.deep, { opacity: 0.3, rotation: Math.PI / 2 }))
  }
  group.add(overlay)

  const lightning = (() => {
    const pts = pos.map((p) => p.clone().setZ(0.4))
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    return new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: pal.glow, transparent: true, opacity: 0.55 }),
    )
  })()
  group.add(lightning)

  const dust = motes(320, 9, pal.key, { seed: params.seed, size: 0.045, opacity: 0.34 })
  group.add(dust)

  return {
    group,
    distance: 15.5,
    update(t) {
      // The lightning flash descends Kether to Malkuth on a loop.
      const head = (t * 0.32) % 1
      orbs.children.forEach((o) => {
        const f = o.userData.i / 9
        const near = Math.max(0, 1 - Math.abs(f - head) * 5)
        o.scale.setScalar(1 + near * 0.6 + Math.sin(t * 1.3 + o.userData.i) * 0.05)
        o.userData.core.material.emissiveIntensity = 1.4 + near * 3
      })
      pathGroup.children.forEach((p) => {
        p.material.opacity = 0.18 + 0.34 * (0.5 + 0.5 * Math.sin(t * 0.8 - p.userData.i * 0.28))
      })
      lightning.material.opacity = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.6))
      overlay.children.forEach((c, i) => {
        if (c.userData.w !== undefined) c.rotation.z = t * 0.06 * (c.userData.w % 2 ? 1 : -1)
        else if (c.isLine) c.rotation.z = t * 0.03
      })
      driftMotes(dust, t, 0.14, 0.26)
    },
  }
}

/* ----------------------------------------------------------------- tarot */

export function tarot({ pal, rand, params }) {
  const group = new THREE.Group()
  const COUNT = 22
  const R = 5.6

  const cards = []
  const geo = new THREE.PlaneGeometry(1.0, 1.66)
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * TAU
    const card = new THREE.Group()

    const face = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: pal.deep,
        emissive: pal.key,
        emissiveIntensity: 0.24,
        roughness: 0.6,
        metalness: 0.2,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    )
    card.add(face, edges(geo, pal.accent, 0.6))

    const numeral = glyph(
      i === 0 ? '🃏' : String(i),
      0.4,
      `#${new THREE.Color(pal.glow).getHexString()}`,
      0.8,
    )
    numeral.position.set(0, 0.52, 0.03)
    card.add(numeral)

    // A small emblem stands in for each trump's imagery.
    const pip = node(0.09, pal.glow, { glow: 1.6, halo: 2.6 })
    pip.position.set(0, -0.1, 0.04)
    card.add(pip)

    card.position.set(Math.cos(a) * R, Math.sin(a) * 1.35, Math.sin(a) * R)
    card.userData.a = a
    card.userData.face = face
    card.userData.pip = pip
    cards.push(card)
    group.add(card)
  }

  // Four suits as elemental rings beneath.
  const suits = new THREE.Group()
  ;['🜂', '🜄', '🜁', '🜃'].forEach((g, i) => {
    const holder = new THREE.Group()
    const a = (i / 4) * TAU + Math.PI / 4
    holder.position.set(Math.cos(a) * 2.4, -3.4, Math.sin(a) * 2.4)
    holder.add(glyph(g, 0.7, `#${new THREE.Color(pal.accent).getHexString()}`, 0.75))
    holder.add(ringLine(0.62, pal.deep, { opacity: 0.45 }))
    suits.add(holder)
  })
  group.add(suits)

  group.add(ringLine(R + 0.9, pal.deep, { opacity: 0.26 }).rotateX(Math.PI / 2))

  const dust = motes(300, 10, pal.key, { seed: params.seed, size: 0.045, opacity: 0.32 })
  group.add(dust)

  return {
    group,
    // Wide enough that the full arc clears the side panel and the rail.
    distance: 20,
    update(t) {
      group.rotation.y = t * 0.11
      cards.forEach((c, i) => {
        // Always face the viewer as the arc turns.
        c.rotation.y = -group.rotation.y
        c.position.y = Math.sin(c.userData.a + t * 0.5) * 1.35
        const lift = 0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.3)
        c.userData.face.material.emissiveIntensity = 0.12 + lift * 0.55
        c.userData.pip.scale.setScalar(0.7 + lift * 0.7)
      })
      suits.rotation.y = -t * 0.16
      driftMotes(dust, t, 0.14, 0.26)
    },
  }
}

/* ---------------------------------------------------------------- cipher */

export function cipher({ pal, rand, params }) {
  const group = new THREE.Group()
  const COLS = 24
  const ROWS = 14

  // A grid of glyphs, half in one "typeface" state and half in the other:
  // the bilateral cipher rendered as a visible binary field.
  const cells = []
  const geo = new THREE.PlaneGeometry(0.34, 0.34)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const on = rand() > 0.5
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: on ? pal.glow : pal.deep,
          transparent: true,
          opacity: on ? 0.85 : 0.3,
        }),
      )
      mesh.position.set((c - COLS / 2 + 0.5) * 0.44, (r - ROWS / 2 + 0.5) * 0.44, 0)
      mesh.userData = { on, r, c, phase: rand() * TAU }
      cells.push(mesh)
      group.add(mesh)
    }
  }

  // A frame, and the two letterform states named at the side.
  const border = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS * 0.44 + 0.7, ROWS * 0.44 + 0.7),
    new THREE.MeshBasicMaterial({ color: pal.deep, transparent: true, opacity: 0.18 }),
  )
  border.position.z = -0.05
  group.add(border, edges(border.geometry, pal.key, 0.6))

  const a = glyph('A', 0.6, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9)
  a.position.set(-COLS * 0.24 - 0.9, ROWS * 0.2, 0.1)
  const b = glyph('B', 0.6, `#${new THREE.Color(pal.accent).getHexString()}`, 0.55)
  b.position.set(-COLS * 0.24 - 0.9, ROWS * 0.2 - 0.8, 0.1)
  group.add(a, b)

  // Sweeping decode beam.
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, ROWS * 0.44 + 0.7),
    new THREE.MeshBasicMaterial({
      color: pal.glow,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  group.add(beam)

  const dust = motes(240, 9, pal.key, { seed: params.seed, size: 0.04, opacity: 0.28 })
  group.add(dust)

  return {
    group,
    distance: 14.5,
    update(t) {
      const sweep = (((t * 0.35) % 1) - 0.5) * COLS * 0.44
      beam.position.x = sweep
      cells.forEach((cell) => {
        const d = Math.abs(cell.position.x - sweep)
        const near = Math.exp(-(d * d) / 0.6)
        const base = cell.userData.on ? 0.85 : 0.22
        cell.material.opacity = base + near * 0.6
        cell.scale.setScalar(1 + near * 0.5)
        cell.position.z = near * 0.35 + Math.sin(t + cell.userData.phase) * 0.02
      })
      driftMotes(dust, t, 0.1, 0.22)
    },
  }
}
