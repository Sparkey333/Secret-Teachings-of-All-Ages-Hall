/**
 * Cosmic archetypes — the sky, the monument, the veil.
 * orrery · rings · zodiac · sunburst · veil · pyramid · caduceus
 */

import * as THREE from 'three'
import { band, driftMotes, edges, glyph, motes, node, polygonLine, ringLine, segment, shell } from '../builders.js'

const TAU = Math.PI * 2

/* ---------------------------------------------------------------- orrery */

export function orrery({ pal, rand, params }) {
  const group = new THREE.Group()
  const shells = []
  const count = params.mode === 'emissaries' ? 7 : 5

  for (let i = 0; i < count; i++) {
    const r = 2.1 + i * 1.35
    const s = new THREE.Group()
    const ring = band(r, 0.022, i % 2 ? pal.accent : pal.key, { opacity: 0.85 })
    s.add(ring)

    // Each shell is tilted like an armillary band.
    s.rotation.x = (rand() - 0.5) * 1.5
    s.rotation.y = (rand() - 0.5) * 1.5

    const bead = node(0.13 + rand() * 0.06, i % 2 ? pal.glow : pal.accent, { glow: 2.2 })
    bead.userData.r = r
    bead.userData.phase = rand() * TAU
    bead.userData.speed = 0.42 / (i * 0.45 + 1)
    s.add(bead)
    s.userData.bead = bead
    s.userData.drift = (rand() - 0.5) * 0.14

    shells.push(s)
    group.add(s)
  }

  const core = node(0.52, pal.glow, { glow: 2.6, halo: 4.5 })
  group.add(core)

  // A faint outer cage marks the boundary of the known.
  const cage = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const r = ringLine(9.2, pal.deep, { opacity: 0.3 })
    r.rotation.x = (i / 3) * Math.PI
    r.rotation.y = (i / 3) * Math.PI * 0.6
    cage.add(r)
  }
  group.add(cage)

  const dust = motes(420, 11, pal.key, { seed: params.seed, size: 0.05, opacity: 0.42 })
  group.add(dust)

  return {
    group,
    distance: 17,
    update(t) {
      shells.forEach((s, i) => {
        s.rotation.z = t * (0.09 + i * 0.02) * (i % 2 ? 1 : -1)
        s.rotation.y += s.userData.drift * 0.004
        const b = s.userData.bead
        const a = t * b.userData.speed + b.userData.phase
        b.position.set(Math.cos(a) * b.userData.r, Math.sin(a) * b.userData.r, 0)
      })
      core.scale.setScalar(1 + Math.sin(t * 1.4) * 0.06)
      cage.rotation.y = t * 0.02
      driftMotes(dust, t, 0.2, 0.24)
    },
  }
}

/* ----------------------------------------------------------------- rings */

const RING_MODES = {
  atlantis: { count: 5, glyphs: ['🔱'], tilt: 0.85, sink: true },
  tabernacle: { count: 3, glyphs: ['🕎', '📦', '🜂'], tilt: 0.9, sink: false },
  medicine: { count: 4, glyphs: ['✤', '🪶', '☀', '☾'], tilt: 0.2, sink: false },
}

export function rings({ pal, rand, params }) {
  const cfg = RING_MODES[params.mode] ?? RING_MODES.atlantis
  const group = new THREE.Group()
  group.rotation.x = -cfg.tilt

  const tiers = []
  for (let i = 0; i < cfg.count; i++) {
    const r = 1.9 + i * 1.5
    const tier = new THREE.Group()

    tier.add(band(r, 0.045, i % 2 ? pal.key : pal.accent, { opacity: 0.92 }))
    tier.add(ringLine(r - 0.34, pal.deep, { opacity: 0.55 }))

    // Radial spokes tie the tiers together.
    const spokes = 6 + i * 2
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * TAU + rand() * 0.1
      tier.add(
        segment(
          new THREE.Vector3(Math.cos(a) * (r - 0.34), Math.sin(a) * (r - 0.34), 0),
          new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0),
          pal.accent,
          0.3,
        ),
      )
    }

    tier.position.z = i * 0.28
    tier.userData.speed = (i % 2 ? 1 : -1) * (0.055 + i * 0.012)
    tier.userData.baseZ = tier.position.z
    tiers.push(tier)
    group.add(tier)
  }

  const centre = new THREE.Group()
  cfg.glyphs.forEach((g, i) => {
    const s = glyph(g, 1.15, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9)
    s.position.set(0, 0, 0.9 + i * 0.75)
    centre.add(s)
  })
  centre.add(node(0.4, pal.glow, { glow: 2.4, halo: 5 }))
  group.add(centre)

  // Ground plane suggests water for Atlantis, desert floor otherwise.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(11, 96),
    new THREE.MeshStandardMaterial({
      color: pal.deep,
      transparent: true,
      opacity: 0.34,
      roughness: 0.9,
      metalness: 0.15,
      side: THREE.DoubleSide,
    }),
  )
  floor.position.z = -0.6
  group.add(floor)

  const dust = motes(300, 10, pal.accent, { seed: params.seed, size: 0.045, opacity: 0.35 })
  group.add(dust)

  return {
    group,
    distance: 16,
    update(t) {
      tiers.forEach((tier, i) => {
        tier.rotation.z = t * tier.userData.speed
        if (cfg.sink) {
          // Slow submergence, staggered from the outside in.
          tier.position.z = tier.userData.baseZ - (1 - Math.cos(t * 0.24 + i * 0.55)) * 0.42
        }
      })
      centre.rotation.z = -t * 0.1
      driftMotes(dust, t, 0.14, 0.3)
    },
  }
}

/* ---------------------------------------------------------------- zodiac */

const SIGNS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓']

export function zodiac({ pal, params }) {
  const group = new THREE.Group()
  const wheel = new THREE.Group()

  wheel.add(band(6.1, 0.05, pal.key, { opacity: 0.95 }))
  wheel.add(ringLine(5.2, pal.accent, { opacity: 0.5 }))
  wheel.add(ringLine(4.0, pal.deep, { opacity: 0.45 }))

  const marks = []
  SIGNS.forEach((sign, i) => {
    const a = (i / 12) * TAU + Math.PI / 2
    const s = glyph(sign, 0.86, `#${new THREE.Color(pal.glow).getHexString()}`, 0.92)
    s.position.set(Math.cos(a) * 5.65, Math.sin(a) * 5.65, 0)
    wheel.add(s)
    marks.push(s)

    // Division line at each cusp.
    const ca = a - Math.PI / 12
    wheel.add(
      segment(
        new THREE.Vector3(Math.cos(ca) * 5.2, Math.sin(ca) * 5.2, 0),
        new THREE.Vector3(Math.cos(ca) * 6.1, Math.sin(ca) * 6.1, 0),
        pal.accent,
        0.4,
      ),
    )
  })

  // Triplicities: the four elemental triangles.
  for (let e = 0; e < 4; e++) {
    const pts = []
    for (let k = 0; k < 4; k++) {
      const idx = (e + k * 3) % 12
      const a = (idx / 12) * TAU + Math.PI / 2
      pts.push(new THREE.Vector3(Math.cos(a) * 4.0, Math.sin(a) * 4.0, 0))
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    wheel.add(
      new THREE.Line(geo, new THREE.LineBasicMaterial({ color: pal.accent, transparent: true, opacity: 0.34 })),
    )
  }

  group.add(wheel)

  // The melothesic body: a column of nodes from head to feet.
  const body = new THREE.Group()
  for (let i = 0; i < 12; i++) {
    const n = node(0.09, pal.glow, { glow: 1.8, halo: 3 })
    n.position.set(0, 3.1 - i * 0.56, 0.9)
    body.add(n)
  }
  group.add(body)

  const dust = motes(360, 9, pal.key, { seed: params.seed, size: 0.05, opacity: 0.4 })
  group.add(dust)

  return {
    group,
    distance: 15.5,
    update(t) {
      // Slow retrograde drift: the precession the chapter describes.
      wheel.rotation.z = -t * 0.045
      marks.forEach((m, i) => {
        m.material.opacity = 0.55 + 0.42 * (0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.5))
      })
      body.children.forEach((n, i) => {
        n.scale.setScalar(1 + Math.sin(t * 1.6 - i * 0.42) * 0.35)
      })
      driftMotes(dust, t, 0.16, 0.28)
    },
  }
}

/* -------------------------------------------------------------- sunburst */

export function sunburst({ pal, rand, params }) {
  const group = new THREE.Group()

  // Three concentric suns: material, intellectual, spiritual.
  const suns = []
  const radii = [1.0, 1.9, 3.0]
  const opacities = [1, 0.42, 0.2]
  radii.forEach((r, i) => {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(r, 40, 30),
      new THREE.MeshStandardMaterial({
        color: i === 0 ? pal.glow : pal.key,
        emissive: i === 0 ? pal.glow : pal.accent,
        emissiveIntensity: i === 0 ? 2.6 : 0.9,
        transparent: i > 0,
        opacity: opacities[i],
        roughness: 0.25,
      }),
    )
    suns.push(s)
    group.add(s)
  })

  // Radiating hands, in the manner of the Aten reliefs.
  const rays = new THREE.Group()
  const RAY_COUNT = 36
  for (let i = 0; i < RAY_COUNT; i++) {
    const a = (i / RAY_COUNT) * TAU
    const len = 2.4 + rand() * 2.4
    const ray = segment(
      new THREE.Vector3(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0),
      new THREE.Vector3(Math.cos(a) * (3.2 + len), Math.sin(a) * (3.2 + len), 0),
      i % 3 === 0 ? pal.glow : pal.key,
      0.55,
    )
    ray.userData.phase = rand() * TAU
    rays.add(ray)
  }
  group.add(rays)

  const halo = ringLine(7.4, pal.accent, { opacity: 0.36 })
  group.add(halo)
  const halo2 = polygonLine(8.6, 12, pal.deep, { opacity: 0.4 })
  group.add(halo2)

  const dust = motes(500, 12, pal.glow, { seed: params.seed, size: 0.055, opacity: 0.5 })
  group.add(dust)

  return {
    group,
    light: pal.glow,
    distance: 18,
    update(t) {
      suns[1].rotation.y = t * 0.16
      suns[2].rotation.y = -t * 0.1
      suns[0].scale.setScalar(1 + Math.sin(t * 1.7) * 0.05)
      rays.rotation.z = t * 0.05
      rays.children.forEach((r) => {
        r.material.opacity = 0.22 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.5 + r.userData.phase))
      })
      halo.rotation.z = -t * 0.07
      halo2.rotation.z = t * 0.03
      driftMotes(dust, t, 0.22, 0.32)
    },
  }
}

/* ------------------------------------------------------------------ veil */

export function veil({ pal, rand, params }) {
  const group = new THREE.Group()
  const bembine = params.mode === 'bembine'

  // The veil: a curtain of vertical filaments the eye cannot quite see past.
  const curtain = new THREE.Group()
  const STRANDS = 56
  for (let i = 0; i < STRANDS; i++) {
    const x = (i / (STRANDS - 1) - 0.5) * 9.4
    const pts = []
    for (let k = 0; k <= 26; k++) {
      pts.push(new THREE.Vector3(x, (k / 26 - 0.5) * 8.4, 0))
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: pal.key, transparent: true, opacity: 0.34 }),
    )
    line.userData.phase = rand() * TAU
    line.userData.x = x
    curtain.add(line)
  }
  curtain.position.z = 2.2
  group.add(curtain)

  // Behind the veil: either the lunar figure, or the Table's three registers.
  const behind = new THREE.Group()
  if (bembine) {
    for (let r = -1; r <= 1; r++) {
      const reg = new THREE.Group()
      reg.position.y = r * 2.3
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.9),
        new THREE.MeshStandardMaterial({
          color: pal.deep,
          emissive: pal.key,
          emissiveIntensity: 0.22,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
        }),
      )
      reg.add(plate)
      for (let k = 0; k < 7; k++) {
        const n = node(0.11, pal.accent, { glow: 1.6, halo: 2.6 })
        n.position.set((k - 3) * 1.15, 0, 0.12)
        reg.add(n)
      }
      behind.add(reg)
    }
    const shrine = glyph('🜚', 1.5, `#${new THREE.Color(pal.glow).getHexString()}`, 0.95)
    shrine.position.set(0, 0, 0.4)
    behind.add(shrine)
  } else {
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 44, 34),
      new THREE.MeshStandardMaterial({
        color: pal.accent,
        emissive: pal.glow,
        emissiveIntensity: 0.8,
        roughness: 0.6,
      }),
    )
    behind.add(moon)
    behind.add(ringLine(3.1, pal.key, { opacity: 0.5 }))
    behind.add(polygonLine(4.2, 3, pal.accent, { opacity: 0.35, rotation: Math.PI / 2 }))
    const throne = glyph('🜛', 1.3, `#${new THREE.Color(pal.glow).getHexString()}`, 0.9)
    throne.position.set(0, 0, 2.1)
    behind.add(throne)
  }
  group.add(behind)

  const dust = motes(320, 9, pal.accent, { seed: params.seed, size: 0.045, opacity: 0.35 })
  group.add(dust)

  return {
    group,
    distance: 15,
    update(t, dt, pointer) {
      // The veil parts where the pointer is: the reader lifts it themselves.
      const px = (pointer?.x ?? 0) * 4.7
      curtain.children.forEach((line) => {
        const d = line.userData.x - px
        const near = Math.exp(-(d * d) / 2.6)
        line.position.x = Math.sign(d || 1) * near * 1.5
        line.material.opacity = 0.34 * (1 - near * 0.92)
        line.position.y = Math.sin(t * 0.7 + line.userData.phase) * 0.11
      })
      behind.rotation.y = Math.sin(t * 0.18) * 0.24
      driftMotes(dust, t, 0.12, 0.26)
    },
  }
}

/* --------------------------------------------------------------- pyramid */

export function pyramid({ pal, params }) {
  const group = new THREE.Group()
  const H = 5.2
  const R = 4.6

  const geo = new THREE.ConeGeometry(R, H, 4, 1, true)
  const body = shell(geo, pal.key, 0.14)
  body.rotation.y = Math.PI / 4
  group.add(body)

  const wire = edges(geo, pal.accent, 0.8)
  wire.rotation.y = Math.PI / 4
  group.add(wire)

  // Course lines up the faces.
  for (let i = 1; i < 9; i++) {
    const f = i / 9
    const r = R * (1 - f)
    const ring = polygonLine(r * Math.SQRT2 * 0.707, 4, pal.deep, {
      opacity: 0.32,
      rotation: Math.PI / 4,
    })
    ring.rotation.x = Math.PI / 2
    ring.position.y = -H / 2 + f * H
    group.add(ring)
  }

  // The passages: descending, ascending, grand gallery.
  const passages = new THREE.Group()
  const descending = segment(
    new THREE.Vector3(0, H / 2 - 1.1, 1.4),
    new THREE.Vector3(0, -H / 2 + 0.3, -0.9),
    pal.glow,
    0.7,
  )
  const ascending = segment(
    new THREE.Vector3(0, -H / 2 + 1.5, -0.2),
    new THREE.Vector3(0, 0.4, 0.55),
    pal.glow,
    0.7,
  )
  passages.add(descending, ascending)
  group.add(passages)

  // The chamber and its coffer.
  const chamber = new THREE.Group()
  chamber.position.set(0, 0.45, 0.2)
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.85, 1.0),
    new THREE.MeshStandardMaterial({
      color: pal.deep,
      emissive: pal.key,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.45,
    }),
  )
  chamber.add(room, edges(room.geometry, pal.glow, 0.85))
  const coffer = node(0.16, pal.glow, { glow: 3, halo: 5 })
  chamber.add(coffer)
  group.add(chamber)

  // Shaft of light from apex to chamber.
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.42, H * 0.9, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: pal.glow,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  shaft.position.y = 0.55
  group.add(shaft)

  const capstone = node(0.24, pal.glow, { glow: 3.2, halo: 6 })
  capstone.position.y = H / 2 + 0.35
  group.add(capstone)

  const sand = motes(340, 10, pal.key, { seed: params.seed, size: 0.05, opacity: 0.4 })
  group.add(sand)

  return {
    group,
    light: pal.glow,
    distance: 15,
    update(t) {
      group.rotation.y = Math.sin(t * 0.13) * 0.42
      capstone.scale.setScalar(1 + Math.sin(t * 2) * 0.16)
      coffer.scale.setScalar(1 + Math.sin(t * 1.3 + 1) * 0.22)
      shaft.material.opacity = 0.1 + 0.09 * (0.5 + 0.5 * Math.sin(t * 0.9))
      driftMotes(sand, t, 0.18, 0.22)
    },
  }
}

/* -------------------------------------------------------------- caduceus */

export function caduceus({ pal, params }) {
  const group = new THREE.Group()

  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 8.2, 16),
    new THREE.MeshStandardMaterial({
      color: pal.key,
      metalness: 0.9,
      roughness: 0.24,
      emissive: pal.key,
      emissiveIntensity: 0.2,
    }),
  )
  group.add(staff)

  // Two helical serpents, counter-wound.
  const serpents = []
  for (let s = 0; s < 2; s++) {
    const dir = s ? 1 : -1
    const pts = []
    for (let i = 0; i <= 220; i++) {
      const f = i / 220
      const a = f * TAU * 3.2 * dir
      pts.push(new THREE.Vector3(Math.cos(a) * 0.92, -4.0 + f * 8.0, Math.sin(a) * 0.92))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 220, 0.085, 10, false),
      new THREE.MeshStandardMaterial({
        color: s ? pal.accent : pal.glow,
        metalness: 0.55,
        roughness: 0.32,
        emissive: s ? pal.accent : pal.glow,
        emissiveIntensity: 0.42,
      }),
    )
    serpents.push(mesh)
    group.add(mesh)
  }

  // Wings at the head of the staff.
  const wings = new THREE.Group()
  for (let w = 0; w < 2; w++) {
    const sign = w ? 1 : -1
    const wing = new THREE.Group()
    for (let f = 0; f < 7; f++) {
      const len = 1.9 - f * 0.19
      const feather = segment(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(sign * len, -f * 0.24 + 0.35, 0),
        pal.glow,
        0.62 - f * 0.05,
      )
      wing.add(feather)
    }
    wing.position.set(sign * 0.22, 3.5, 0)
    wings.add(wing)
  }
  group.add(wings)

  const orb = node(0.34, pal.glow, { glow: 3, halo: 5 })
  orb.position.y = 4.35
  group.add(orb)

  const tablet = glyph('☿', 1.6, `#${new THREE.Color(pal.glow).getHexString()}`, 0.85)
  tablet.position.set(0, -4.6, 0)
  group.add(tablet)

  // "As above, so below" — two mirrored rings.
  const above = ringLine(2.7, pal.accent, { opacity: 0.4 })
  above.position.y = 3.1
  above.rotation.x = Math.PI / 2
  const below = ringLine(2.7, pal.accent, { opacity: 0.4 })
  below.position.y = -3.1
  below.rotation.x = Math.PI / 2
  group.add(above, below)

  const dust = motes(330, 9, pal.key, { seed: params.seed, size: 0.048, opacity: 0.38 })
  group.add(dust)

  return {
    group,
    distance: 16,
    update(t) {
      group.rotation.y = t * 0.16
      serpents.forEach((s, i) => {
        s.material.emissiveIntensity = 0.28 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * Math.PI))
      })
      wings.children.forEach((w, i) => {
        w.rotation.z = Math.sin(t * 1.1) * 0.12 * (i ? -1 : 1)
      })
      orb.scale.setScalar(1 + Math.sin(t * 1.8) * 0.1)
      above.rotation.z = t * 0.24
      below.rotation.z = -t * 0.24
      driftMotes(dust, t, 0.15, 0.3)
    },
  }
}
