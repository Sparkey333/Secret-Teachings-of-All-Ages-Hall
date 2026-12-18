/**
 * Material and emblematic archetypes.
 * glyphfield · herbarium · lattice · elements · alembic · seals · rosecross · cross · crescent
 */

import * as THREE from 'three'
import { band, driftMotes, edges, glyph, motes, node, polygonLine, ringLine, segment, shell } from '../builders.js'

const TAU = Math.PI * 2

/* ------------------------------------------------------------ glyphfield */

const FIELDS = {
  bestiary: ['🐍', '🪲', '🔥', '🐟', '🦋', '🐛', '🦂', '🕊', '🐝', '🦉', '🐘', '🐐'],
  composite: ['🦁', '🦅', '🐂', '🐎', '🐉', '🦌', '🐏', '🦇', '🐺', '🦚', '🐫', '🦢'],
  animals: ['🐍', '🦁', '🦅', '🐂', '🐟', '🕊', '🦂', '🐺'],
}

export function glyphfield({ pal, rand, params }) {
  const group = new THREE.Group()
  const set = FIELDS[params.mode] ?? FIELDS.bestiary

  // Creatures ride nested orbital shells: a constellation of qualities.
  const shells = []
  for (let s = 0; s < 3; s++) {
    const holder = new THREE.Group()
    const r = 2.6 + s * 1.9
    const count = 4 + s * 2
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rand() * 0.4
      const item = new THREE.Group()
      const char = set[(s * 5 + i) % set.length]
      item.add(glyph(char, 0.9 + rand() * 0.3, `#${new THREE.Color(pal.glow).getHexString()}`, 0.86))
      item.add(ringLine(0.72, pal.deep, { opacity: 0.36 }))
      item.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.55, Math.sin(a * 1.7) * r * 0.4)
      item.userData.phase = rand() * TAU
      holder.add(item)
    }
    holder.userData.speed = (s % 2 ? 1 : -1) * (0.1 - s * 0.02)
    holder.rotation.x = (rand() - 0.5) * 0.6
    shells.push(holder)
    group.add(holder)
  }

  // The ouroboros closes the field.
  const ouro = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 80 }, (_, i) => {
      const a = (i / 79) * TAU
      return new THREE.Vector3(Math.cos(a) * 1.55, Math.sin(a) * 1.55, Math.sin(a * 3) * 0.14)
    }),
    true,
  )
  ouro.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(curve, 140, 0.11, 10, true),
      new THREE.MeshStandardMaterial({
        color: pal.key,
        metalness: 0.6,
        roughness: 0.35,
        emissive: pal.key,
        emissiveIntensity: 0.42,
      }),
    ),
  )
  group.add(ouro)
  group.add(node(0.3, pal.glow, { glow: 2.4, halo: 4.4 }))

  const dust = motes(340, 10, pal.accent, { seed: params.seed, size: 0.048, opacity: 0.36 })
  group.add(dust)

  return {
    group,
    distance: 16.5,
    update(t) {
      shells.forEach((s) => {
        s.rotation.z = t * s.userData.speed
        s.rotation.y = t * s.userData.speed * 0.6
        s.children.forEach((item) => {
          item.rotation.z = -s.rotation.z
          const p = 0.5 + 0.5 * Math.sin(t * 1.2 + item.userData.phase)
          item.scale.setScalar(0.85 + p * 0.28)
        })
      })
      ouro.rotation.z = -t * 0.2
      driftMotes(dust, t, 0.16, 0.28)
    },
  }
}

/* ------------------------------------------------------------- herbarium */

export function herbarium({ pal, rand, params }) {
  const group = new THREE.Group()

  // A phyllotactic spiral: the growth law the doctrine of signatures reads.
  const PETALS = 144
  const petals = []
  const GOLDEN = Math.PI * (3 - Math.sqrt(5))
  const geo = new THREE.CircleGeometry(0.19, 12)
  for (let i = 0; i < PETALS; i++) {
    const a = i * GOLDEN
    const r = 0.36 * Math.sqrt(i)
    const hue = 0.28 + (i / PETALS) * 0.14
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(hue, 0.5, 0.45 + (i / PETALS) * 0.25),
        emissive: pal.key,
        emissiveIntensity: 0.24,
        roughness: 0.7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.86,
      }),
    )
    mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(i * 0.3) * 0.12)
    mesh.scale.setScalar(0.4 + (i / PETALS) * 0.9)
    mesh.userData = { i, a, r }
    petals.push(mesh)
    group.add(mesh)
  }

  // The world tree: a trunk with branching limbs above and roots below.
  const tree = new THREE.Group()
  function branch(from, dir, len, depth) {
    if (depth === 0) return
    const to = from.clone().add(dir.clone().multiplyScalar(len))
    tree.add(segment(from, to, depth > 2 ? pal.key : pal.accent, 0.28 + depth * 0.08))
    for (let k = -1; k <= 1; k += 2) {
      const nd = dir
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), k * (0.42 + rand() * 0.2))
        .normalize()
      branch(to, nd, len * 0.7, depth - 1)
    }
  }
  branch(new THREE.Vector3(0, 0, -1.2), new THREE.Vector3(0, 1, 0), 1.7, 4)
  branch(new THREE.Vector3(0, 0, -1.2), new THREE.Vector3(0, -1, 0), 1.35, 3)
  group.add(tree)

  const lotus = glyph('🪷', 1.4, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9)
  lotus.position.set(0, 0, 1.1)
  group.add(lotus)

  group.add(ringLine(7.2, pal.deep, { opacity: 0.3 }))

  const pollen = motes(360, 9, pal.accent, { seed: params.seed, size: 0.05, opacity: 0.4 })
  group.add(pollen)

  return {
    group,
    distance: 16,
    update(t) {
      // The spiral opens and closes: unfolding consciousness.
      const bloom = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 0.35))
      petals.forEach((p) => {
        const r = p.userData.r * bloom
        p.position.x = Math.cos(p.userData.a + t * 0.06) * r
        p.position.y = Math.sin(p.userData.a + t * 0.06) * r
        p.rotation.z = t * 0.2 + p.userData.i * 0.05
      })
      tree.rotation.y = Math.sin(t * 0.14) * 0.3
      lotus.material.opacity = 0.6 + 0.34 * (0.5 + 0.5 * Math.sin(t * 0.9))
      driftMotes(pollen, t, 0.2, 0.3)
    },
  }
}

/* --------------------------------------------------------------- lattice */

export function lattice({ pal, rand, params }) {
  const group = new THREE.Group()

  // A crystal lattice: nodes on a jittered cubic grid, bonded to neighbours.
  const N = 4
  const S = 1.5
  const points = []
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      for (let z = 0; z < N; z++) {
        const p = new THREE.Vector3(
          (x - (N - 1) / 2) * S + (rand() - 0.5) * 0.18,
          (y - (N - 1) / 2) * S + (rand() - 0.5) * 0.18,
          (z - (N - 1) / 2) * S + (rand() - 0.5) * 0.18,
        )
        points.push(p)
      }
    }
  }

  const bonds = new THREE.Group()
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (points[i].distanceTo(points[j]) < S * 1.12) {
        bonds.add(segment(points[i], points[j], pal.key, 0.24))
      }
    }
  }
  group.add(bonds)

  const gems = new THREE.Group()
  points.forEach((p, i) => {
    if (i % 3) return
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setHSL((i / points.length) * 0.8, 0.55, 0.58),
        metalness: 0.2,
        roughness: 0.05,
        transmission: 0.7,
        thickness: 0.5,
        emissive: pal.key,
        emissiveIntensity: 0.3,
      }),
    )
    gem.position.copy(p)
    gem.userData.phase = rand() * TAU
    gems.add(gem)
  })
  group.add(gems)

  // The seven planetary metals ringed around the lattice.
  const metals = new THREE.Group()
  ;['🜚', '🜛', '☿', '♀', '♂', '♃', '♄'].forEach((g, i) => {
    const a = (i / 7) * TAU
    const m = glyph(g, 0.62, `#${new THREE.Color(pal.glow).getHexString()}`, 0.82)
    m.position.set(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 0)
    metals.add(m)
  })
  group.add(metals, ringLine(6.4, pal.deep, { opacity: 0.34 }))

  const dust = motes(280, 10, pal.accent, { seed: params.seed, size: 0.045, opacity: 0.32 })
  group.add(dust)

  return {
    group,
    distance: 17,
    update(t) {
      group.rotation.y = t * 0.13
      group.rotation.x = Math.sin(t * 0.2) * 0.2
      gems.children.forEach((g) => {
        g.rotation.x = t * 0.5 + g.userData.phase
        g.rotation.y = t * 0.35
        g.scale.setScalar(0.85 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + g.userData.phase)))
      })
      metals.children.forEach((m, i) => {
        m.material.opacity = 0.45 + 0.42 * (0.5 + 0.5 * Math.sin(t * 1.1 - i * 0.7))
      })
      bonds.children.forEach((b, i) => {
        b.material.opacity = 0.12 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.7 - i * 0.05))
      })
      driftMotes(dust, t, 0.14, 0.24)
    },
  }
}

/* -------------------------------------------------------------- elements */

const ELEMENTS = [
  { g: '🜂', name: 'Fire', color: 0xe0653f, dir: [0, 1] },
  { g: '🜄', name: 'Water', color: 0x4a9fd8, dir: [0, -1] },
  { g: '🜁', name: 'Air', color: 0xd8cf8a, dir: [1, 0] },
  { g: '🜃', name: 'Earth', color: 0x6d9152, dir: [-1, 0] },
]

export function elements({ pal, rand, params }) {
  const group = new THREE.Group()

  const quarters = []
  ELEMENTS.forEach((el, i) => {
    const q = new THREE.Group()
    q.position.set(el.dir[0] * 3.5, el.dir[1] * 3.5, 0)

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({
        color: el.color,
        emissive: el.color,
        emissiveIntensity: 0.62,
        roughness: 0.45,
        transparent: true,
        opacity: 0.55,
        flatShading: true,
      }),
    )
    q.add(core, edges(core.geometry, el.color, 0.6))

    const mark = glyph(el.g, 0.8, `#${new THREE.Color(el.color).getHexString()}`, 0.95)
    mark.position.z = 1.2
    q.add(mark)

    // Each element's inhabitants: a small swarm in its own colour.
    const swarm = motes(70, 1.6, el.color, { seed: params.seed + i * 13, size: 0.07, opacity: 0.7 })
    q.add(swarm)

    q.userData = { core, swarm, phase: rand() * TAU, color: el.color }
    quarters.push(q)
    group.add(q)
  })

  // The quaternary bound into a cross and a circle.
  group.add(polygonLine(4.95, 4, pal.key, { opacity: 0.55 }))
  group.add(ringLine(5.4, pal.accent, { opacity: 0.38 }))
  group.add(
    segment(new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(0, -3.5, 0), pal.deep, 0.4),
    segment(new THREE.Vector3(-3.5, 0, 0), new THREE.Vector3(3.5, 0, 0), pal.deep, 0.4),
  )

  const quintessence = node(0.5, pal.glow, { glow: 2.8, halo: 5 })
  group.add(quintessence)

  return {
    group,
    distance: 16,
    update(t) {
      group.rotation.z = Math.sin(t * 0.16) * 0.14
      quarters.forEach((q, i) => {
        q.userData.core.rotation.x = t * (0.3 + i * 0.08)
        q.userData.core.rotation.y = t * 0.22
        q.userData.core.material.emissiveIntensity =
          0.4 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.2 + q.userData.phase))
        driftMotes(q.userData.swarm, t + i, 0.22, 0.8)
      })
      quintessence.scale.setScalar(1 + Math.sin(t * 1.5) * 0.14)
    },
  }
}

/* --------------------------------------------------------------- alembic */

const OPUS = [
  { at: 0.0, color: 0x1a1620 },
  { at: 0.34, color: 0xe6e0d0 },
  { at: 0.68, color: 0xd8b040 },
  { at: 1.0, color: 0xd05038 },
]

export function alembic({ pal, rand, params }) {
  const group = new THREE.Group()

  // The vessel: a flask body with a long neck.
  const bodyGeo = new THREE.SphereGeometry(2.0, 40, 32)
  const flask = shell(bodyGeo, pal.accent, 0.15)
  group.add(flask, edges(new THREE.SphereGeometry(2.0, 16, 12), pal.key, 0.2))

  const neck = shell(new THREE.CylinderGeometry(0.42, 0.62, 2.6, 24, 1, true), pal.accent, 0.14)
  neck.position.y = 2.7
  group.add(neck)

  const mouth = band(0.46, 0.07, pal.key, { opacity: 0.9 })
  mouth.position.y = 3.95
  mouth.rotation.x = Math.PI / 2
  group.add(mouth)

  // The matter inside, changing colour through the stages of the work.
  const matter = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 3),
    new THREE.MeshStandardMaterial({
      color: OPUS[0].color,
      emissive: OPUS[0].color,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      flatShading: true,
    }),
  )
  group.add(matter)

  const vapour = motes(260, 1.75, pal.glow, { seed: params.seed, size: 0.07, opacity: 0.6 })
  group.add(vapour)

  // The furnace beneath.
  const furnace = new THREE.Group()
  furnace.position.y = -2.9
  furnace.add(band(1.5, 0.09, pal.key, { opacity: 0.85 }))
  const flame = node(0.42, 0xe0653f, { glow: 2.6, halo: 5 })
  furnace.add(flame)
  group.add(furnace)

  // The three principles ringed around the vessel.
  const principles = new THREE.Group()
  ;['🜍', '🜛', '🜔'].forEach((g, i) => {
    const a = (i / 3) * TAU + Math.PI / 2
    const holder = new THREE.Group()
    holder.position.set(Math.cos(a) * 4.4, Math.sin(a) * 2.2, Math.sin(a) * 2.2)
    holder.add(glyph(g, 0.78, `#${new THREE.Color(pal.glow).getHexString()}`, 0.85))
    holder.add(ringLine(0.62, pal.deep, { opacity: 0.4 }))
    principles.add(holder)
  })
  group.add(principles)

  const stageRing = ringLine(5.6, pal.deep, { opacity: 0.3 })
  group.add(stageRing)

  const from = new THREE.Color()
  const to = new THREE.Color()

  return {
    group,
    distance: 16.5,
    update(t) {
      // Cycle through nigredo → albedo → citrinitas → rubedo.
      const f = (t * 0.075) % 1
      let i = 0
      while (i < OPUS.length - 2 && f > OPUS[i + 1].at) i++
      const span = OPUS[i + 1].at - OPUS[i].at
      const k = span > 0 ? (f - OPUS[i].at) / span : 0
      from.setHex(OPUS[i].color)
      to.setHex(OPUS[i + 1].color)
      const mixed = from.clone().lerp(to, k)
      matter.material.color.copy(mixed)
      matter.material.emissive.copy(mixed)
      matter.material.emissiveIntensity = 0.55 + Math.sin(t * 2) * 0.22
      vapour.material.color.copy(mixed)

      matter.rotation.x = t * 0.28
      matter.rotation.y = t * 0.4
      matter.scale.setScalar(0.9 + Math.sin(t * 1.1) * 0.08)

      driftMotes(vapour, t, 0.5, 1.4)
      flame.scale.setScalar(1 + Math.sin(t * 4.5) * 0.22)
      principles.rotation.y = t * 0.16
      principles.children.forEach((p) => (p.rotation.y = -principles.rotation.y))
      stageRing.rotation.z = t * 0.05
      group.rotation.y = Math.sin(t * 0.12) * 0.22
    },
  }
}

/* ----------------------------------------------------------------- seals */

export function seals({ pal, rand, params }) {
  const group = new THREE.Group()
  const goetia = params.mode === 'goetia'
  const COUNT = 7

  // Seven seals arranged on a ring, opening in sequence.
  const items = []
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * TAU - Math.PI / 2
    const holder = new THREE.Group()
    holder.position.set(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0)

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.86, 40),
      new THREE.MeshStandardMaterial({
        color: pal.deep,
        emissive: pal.key,
        emissiveIntensity: 0.3,
        roughness: 0.6,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    )
    holder.add(disc)
    holder.add(ringLine(0.86, pal.key, { opacity: 0.8 }))
    holder.add(polygonLine(0.62, goetia ? 5 : 7, pal.accent, { opacity: 0.6, rotation: Math.PI / 2 }))

    const mark = glyph(String(i + 1), 0.4, `#${new THREE.Color(pal.glow).getHexString()}`, 0.75)
    mark.position.z = 0.06
    holder.add(mark)

    const spark = node(0.13, pal.glow, { glow: 2.4, halo: 4 })
    spark.position.z = 0.2
    spark.scale.setScalar(0)
    holder.add(spark)

    holder.userData = { i, disc, spark }
    items.push(holder)
    group.add(holder)
  }

  group.add(ringLine(4.4, pal.deep, { opacity: 0.32 }))
  group.add(polygonLine(5.6, goetia ? 5 : 7, pal.key, { opacity: 0.45, rotation: Math.PI / 2 }))
  if (goetia) group.add(ringLine(6.1, pal.accent, { opacity: 0.3 }))

  // The book / centre.
  const centre = new THREE.Group()
  centre.add(glyph(goetia ? '⛧' : '📜', 1.5, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9))
  centre.add(node(0.34, pal.glow, { glow: 2.4, halo: 5 }))
  group.add(centre)

  const dust = motes(300, 10, pal.key, { seed: params.seed, size: 0.048, opacity: 0.34 })
  group.add(dust)

  return {
    group,
    distance: 15.5,
    update(t) {
      // One seal opens at a time, running the circle.
      const head = (t * 0.24) % COUNT
      items.forEach((it) => {
        const d = Math.min(Math.abs(it.userData.i - head), COUNT - Math.abs(it.userData.i - head))
        const open = Math.max(0, 1 - d * 1.4)
        it.userData.disc.material.emissiveIntensity = 0.16 + open * 1.5
        it.userData.disc.material.opacity = 0.85 - open * 0.55
        it.userData.spark.scale.setScalar(open * 1.5)
        it.rotation.z = t * 0.1 + it.userData.i
        it.position.z = open * 0.7
      })
      centre.rotation.z = -t * 0.09
      group.rotation.z = t * 0.02
      driftMotes(dust, t, 0.14, 0.26)
    },
  }
}

/* ------------------------------------------------------------- rosecross */

export function rosecross({ pal, rand, params }) {
  const group = new THREE.Group()
  const wedding = params.mode === 'wedding'

  // The cross: four equal arms in brass.
  const armGeo = new THREE.BoxGeometry(1.05, 5.4, 0.36)
  const cross = new THREE.Group()
  const vertical = new THREE.Mesh(
    armGeo,
    new THREE.MeshStandardMaterial({
      color: pal.key,
      metalness: 0.82,
      roughness: 0.3,
      emissive: pal.key,
      emissiveIntensity: 0.2,
    }),
  )
  const horizontal = vertical.clone()
  horizontal.rotation.z = Math.PI / 2
  cross.add(vertical, horizontal)
  cross.add(edges(armGeo, pal.accent, 0.4))
  group.add(cross)

  // The rose: concentric whorls of petals at the intersection.
  const rose = new THREE.Group()
  const whorls = [
    { n: 3, r: 0.55, s: 0.42 },
    { n: 7, r: 1.05, s: 0.5 },
    { n: 12, r: 1.6, s: 0.55 },
  ]
  whorls.forEach((w, wi) => {
    for (let i = 0; i < w.n; i++) {
      const a = (i / w.n) * TAU + wi * 0.4
      const petal = new THREE.Mesh(
        new THREE.CircleGeometry(w.s, 16, 0, Math.PI),
        new THREE.MeshStandardMaterial({
          color: wi === 0 ? pal.glow : pal.accent,
          emissive: pal.key,
          emissiveIntensity: 0.35,
          roughness: 0.5,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82 - wi * 0.14,
        }),
      )
      petal.position.set(Math.cos(a) * w.r, Math.sin(a) * w.r, 0.3 - wi * 0.08)
      petal.rotation.z = a - Math.PI / 2
      petal.userData = { wi, a, r: w.r }
      rose.add(petal)
    }
  })
  rose.add(node(0.3, pal.glow, { glow: 3, halo: 5 }))
  group.add(rose)

  // King and queen, in the wedding mode.
  const pair = new THREE.Group()
  if (wedding) {
    ;[
      ['♔', -3.2, pal.glow],
      ['♕', 3.2, pal.accent],
    ].forEach(([g, x, c]) => {
      const holder = new THREE.Group()
      holder.position.set(x, 0, 1.5)
      holder.add(glyph(g, 1.15, `#${new THREE.Color(c).getHexString()}`, 0.92))
      holder.add(ringLine(0.9, pal.deep, { opacity: 0.45 }))
      pair.add(holder)
    })
    group.add(pair)
  }

  // Seven-sided vault, echoing the tomb.
  const vault = polygonLine(4.7, 7, pal.accent, { opacity: 0.45, rotation: Math.PI / 2 })
  group.add(vault)
  group.add(ringLine(5.5, pal.deep, { opacity: 0.3 }))

  const dust = motes(320, 10, pal.key, { seed: params.seed, size: 0.048, opacity: 0.34 })
  group.add(dust)

  return {
    group,
    distance: 16,
    update(t) {
      group.rotation.y = Math.sin(t * 0.15) * 0.32
      rose.children.forEach((p) => {
        if (p.userData.wi === undefined) return
        const bloom = 0.7 + 0.32 * (0.5 + 0.5 * Math.sin(t * 0.6 - p.userData.wi * 0.9))
        const r = p.userData.r * bloom
        const a = p.userData.a + t * 0.08 * (p.userData.wi % 2 ? 1 : -1)
        p.position.x = Math.cos(a) * r
        p.position.y = Math.sin(a) * r
        p.rotation.z = a - Math.PI / 2
      })
      vault.rotation.z = t * 0.06
      cross.children.forEach((c) => {
        if (c.material?.emissiveIntensity !== undefined) {
          c.material.emissiveIntensity = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.2))
        }
      })
      if (wedding) {
        pair.children.forEach((p, i) => {
          const sign = i ? 1 : -1
          p.position.x = sign * (3.2 - 1.5 * (0.5 + 0.5 * Math.sin(t * 0.35)))
        })
      }
      driftMotes(dust, t, 0.15, 0.26)
    },
  }
}

/* ----------------------------------------------------------------- cross */

const CROSS_FORMS = [
  { g: '✝', label: 'Latin' },
  { g: '☥', label: 'Ankh' },
  { g: '✚', label: 'Greek' },
  { g: '☨', label: 'Patriarchal' },
  { g: '✠', label: 'Maltese' },
  { g: '⛨', label: 'Shield' },
  { g: '☦', label: 'Orthodox' },
  { g: '✜', label: 'Rotating' },
]

export function cross({ pal, rand, params }) {
  const group = new THREE.Group()
  const mystic = params.mode === 'mystic'

  // Central cross, built from beams.
  const beam = (w, h) =>
    new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.3),
      new THREE.MeshStandardMaterial({
        color: pal.key,
        metalness: 0.78,
        roughness: 0.32,
        emissive: pal.key,
        emissiveIntensity: 0.22,
      }),
    )
  const main = new THREE.Group()
  const v = beam(0.75, 6.0)
  const h = beam(4.2, 0.75)
  h.position.y = 1.35
  main.add(v, h)
  group.add(main)

  // Radiance behind the intersection.
  const rays = new THREE.Group()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU
    rays.add(
      segment(
        new THREE.Vector3(Math.cos(a) * 1.1, 1.35 + Math.sin(a) * 1.1, -0.3),
        new THREE.Vector3(Math.cos(a) * 3.6, 1.35 + Math.sin(a) * 3.6, -0.3),
        pal.glow,
        0.35,
      ),
    )
  }
  group.add(rays)

  const halo = ringLine(1.5, pal.glow, { opacity: 0.7 })
  halo.position.y = 1.35
  halo.position.z = -0.2
  group.add(halo)

  // The variant forms orbit the centre.
  const forms = new THREE.Group()
  CROSS_FORMS.forEach((f, i) => {
    const a = (i / CROSS_FORMS.length) * TAU
    const holder = new THREE.Group()
    holder.position.set(Math.cos(a) * 6.2, Math.sin(a) * 3.1 + 0.6, Math.sin(a) * 2.2)
    holder.add(glyph(f.g, 0.85, `#${new THREE.Color(pal.accent).getHexString()}`, 0.8))
    holder.userData.phase = rand() * TAU
    forms.add(holder)
  })
  group.add(forms)

  if (mystic) {
    const fish = glyph('🐟', 0.9, `#${new THREE.Color(pal.glow).getHexString()}`, 0.75)
    fish.position.set(0, -2.7, 0.6)
    group.add(fish)
  }

  const dust = motes(320, 10, pal.key, { seed: params.seed, size: 0.048, opacity: 0.33 })
  group.add(dust)

  return {
    group,
    distance: 16.5,
    update(t) {
      group.rotation.y = Math.sin(t * 0.14) * 0.3
      rays.rotation.z = t * 0.08
      rays.children.forEach((r, i) => {
        r.material.opacity = 0.12 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4 - i * 0.3))
      })
      halo.scale.setScalar(1 + Math.sin(t * 1.1) * 0.08)
      forms.rotation.y = t * 0.14
      forms.children.forEach((f) => {
        f.rotation.y = -forms.rotation.y
        f.children[0].material.opacity =
          0.42 + 0.42 * (0.5 + 0.5 * Math.sin(t * 1.1 + f.userData.phase))
      })
      driftMotes(dust, t, 0.14, 0.24)
    },
  }
}

/* -------------------------------------------------------------- crescent */

export function crescent({ pal, rand, params }) {
  const group = new THREE.Group()

  // The Ka'aba: a black cube at the centre of concentric circumambulation.
  const cubeGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1)
  const kaaba = new THREE.Mesh(
    cubeGeo,
    new THREE.MeshStandardMaterial({ color: 0x08070c, roughness: 0.85, metalness: 0.25 }),
  )
  group.add(kaaba, edges(cubeGeo, pal.key, 0.9))

  // Circumambulating motes.
  const orbits = []
  for (let o = 0; o < 4; o++) {
    const holder = new THREE.Group()
    const r = 3.2 + o * 1.1
    const count = 16 + o * 8
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU
      const p = node(0.055, pal.accent, { glow: 1.5, halo: 2.4 })
      p.position.set(Math.cos(a) * r, (rand() - 0.5) * 0.4, Math.sin(a) * r)
      holder.add(p)
    }
    holder.userData.speed = 0.18 - o * 0.03
    orbits.push(holder)
    group.add(holder)
  }

  // Interlaced geometric star — the girih pattern as theology.
  const star = new THREE.Group()
  for (let layer = 0; layer < 3; layer++) {
    const sides = 8
    for (let k = 0; k < 2; k++) {
      const poly = polygonLine(4.6 + layer * 1.1, sides, layer === 0 ? pal.glow : pal.key, {
        opacity: 0.42 - layer * 0.08,
        rotation: (k * Math.PI) / sides + layer * 0.15,
      })
      poly.rotation.x = Math.PI / 2
      poly.position.y = -2.2
      star.add(poly)
    }
  }
  group.add(star)

  const moon = glyph('☪', 1.6, `#${new THREE.Color(pal.glow).getHexString()}`, 0.92)
  moon.position.set(0, 3.6, 0)
  group.add(moon)

  const arc = ringLine(6.6, pal.deep, { opacity: 0.32 })
  arc.rotation.x = Math.PI / 2
  arc.position.y = -2.2
  group.add(arc)

  const dust = motes(320, 10, pal.accent, { seed: params.seed, size: 0.045, opacity: 0.32 })
  group.add(dust)

  return {
    group,
    distance: 17,
    update(t) {
      orbits.forEach((o) => (o.rotation.y = t * o.userData.speed))
      star.rotation.y = -t * 0.05
      star.children.forEach((p, i) => {
        p.material.opacity = 0.16 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.4))
      })
      moon.material.opacity = 0.62 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.1))
      kaaba.rotation.y = Math.sin(t * 0.1) * 0.14
      group.rotation.x = Math.sin(t * 0.13) * 0.12
      driftMotes(dust, t, 0.14, 0.26)
    },
  }
}
