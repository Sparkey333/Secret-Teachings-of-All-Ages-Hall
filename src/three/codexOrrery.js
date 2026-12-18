/**
 * The Codex Orrery — the dashboard's navigable 3D map.
 *
 * Eight concentric spheres, one per thematic Sphere of the curriculum, each
 * carrying its chapters as gate-nodes. Completed gates burn bright; sealed
 * spheres grow a brass band. Clicking a gate opens its chamber.
 */

import * as THREE from 'three'
import { band, driftMotes, glyph, motes, node, polygonLine, ringLine, segment } from './builders.js'
import { palette } from './palette.js'

const TAU = Math.PI * 2

export function buildCodexOrrery(codex, progress, onPick) {
  const group = new THREE.Group()
  const raycaster = new THREE.Raycaster()
  const pick = new THREE.Vector2()
  const gates = []
  const shells = []

  codex.spheres.forEach((sphere, si) => {
    const pal = palette(sphere.palette)
    const chapters = codex.chapters.filter((c) => c.sphere === sphere.id)
    const radius = 3.0 + si * 1.55
    const shell = new THREE.Group()

    // Orbital track.
    const track = ringLine(radius, pal.key, { opacity: 0.36 })
    shell.add(track)

    // The Key band appears once the sphere is complete.
    const keyBand = band(radius, 0.032, pal.glow, { opacity: 0 })
    keyBand.material.transparent = true
    shell.add(keyBand)

    // Sphere glyph, riding just off the track.
    const mark = glyph(sphere.glyph, 0.68, `#${new THREE.Color(pal.glow).getHexString()}`, 0.6)
    mark.position.set(radius + 0.75, 0, 0)
    shell.add(mark)

    chapters.forEach((chapter, ci) => {
      const a = (ci / chapters.length) * TAU + si * 0.42
      const g = node(0.135, pal.key, { glow: 1.1, halo: 2.6 })
      g.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0)
      // Merge, never replace: node() stores its core/halo handles on userData.
      Object.assign(g.userData, { chapter, sphere, pal, angle: a, radius, base: 0.135 })
      shell.add(g)
      gates.push(g)

      // A tick joining the gate to its track.
      shell.add(
        segment(
          new THREE.Vector3(Math.cos(a) * (radius - 0.22), Math.sin(a) * (radius - 0.22), 0),
          new THREE.Vector3(Math.cos(a) * (radius + 0.22), Math.sin(a) * (radius + 0.22), 0),
          pal.accent,
          0.3,
        ),
      )
    })

    // Each shell tilts a little, so the whole reads as an armillary.
    shell.rotation.x = -0.34 + si * 0.055
    shell.rotation.y = si * 0.16
    shell.userData = { speed: (si % 2 ? 1 : -1) * (0.028 - si * 0.002), keyBand, mark, pal }
    shells.push(shell)
    group.add(shell)
  })

  // The centre: the book itself.
  const core = new THREE.Group()
  core.add(node(0.62, 0xf5d38a, { glow: 2.4, halo: 4.6 }))
  core.add(polygonLine(1.35, 3, 0xd9a94a, { opacity: 0.5, rotation: Math.PI / 2 }))
  core.add(polygonLine(1.35, 3, 0xd9a94a, { opacity: 0.5, rotation: -Math.PI / 2 }))
  group.add(core)

  const dust = motes(560, 15, 0xd9a94a, { seed: 1928, size: 0.05, opacity: 0.38 })
  group.add(dust)

  // Outer boundary.
  const bound = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const r = ringLine(15.4, 0x3a3730, { opacity: 0.3 })
    r.rotation.x = (i / 3) * Math.PI
    r.rotation.y = (i / 3) * Math.PI * 0.7
    bound.add(r)
  }
  group.add(bound)

  let hovered = null
  let hoverName = null

  /** Refresh node appearance from progression state. */
  function sync(state) {
    for (const g of gates) {
      const s = state.chapter(g.userData.chapter.id)
      const pal = g.userData.pal
      const core = g.userData.core
      const halo = g.userData.halo
      if (s.read && s.passed) {
        core.material.color.set(pal.glow)
        core.material.emissive.set(pal.glow)
        core.material.emissiveIntensity = 2.6
        halo.material.color.set(pal.glow)
        halo.material.opacity = 0.75
        g.userData.base = 0.185
      } else if (s.read) {
        core.material.color.set(pal.accent)
        core.material.emissive.set(pal.accent)
        core.material.emissiveIntensity = 1.5
        halo.material.opacity = 0.5
        g.userData.base = 0.155
      } else {
        core.material.color.set(pal.key)
        core.material.emissive.set(pal.key)
        core.material.emissiveIntensity = 0.5
        halo.material.opacity = 0.22
        g.userData.base = 0.125
      }
      g.scale.setScalar(g.userData.base / 0.135)
    }

    state.keys.forEach((k, i) => {
      const shell = shells[i]
      if (!shell) return
      shell.userData.keyBand.material.opacity = k.won ? 0.85 : 0
      shell.userData.mark.material.opacity = k.won ? 0.95 : 0.4
    })
  }

  /** Hit-test the gate nodes against a normalised pointer position. */
  function hit(pointer, camera) {
    raycaster.setFromCamera(pointer, camera)
    const targets = gates.map((g) => g.userData.core)
    const found = raycaster.intersectObjects(targets, false)
    if (!found.length) return null
    return gates.find((g) => g.userData.core === found[0].object) ?? null
  }

  return {
    group,
    distance: 24,
    gates,
    sync,
    /** Called by the dashboard on click; resolves to a chapter or null. */
    pickAt(pointer, camera) {
      const g = hit(pointer, camera)
      return g?.userData.chapter ?? null
    },
    hoverAt(pointer, camera) {
      const g = hit(pointer, camera)
      hovered = g
      const name = g?.userData.chapter.short ?? null
      if (name !== hoverName) {
        hoverName = name
        onPick?.hover?.(g?.userData.chapter ?? null)
      }
      return g
    },
    update(t) {
      shells.forEach((s) => {
        s.rotation.z = t * s.userData.speed
      })
      core.rotation.z = t * 0.12
      core.children[1].rotation.z = t * 0.2
      core.children[2].rotation.z = -t * 0.2
      bound.rotation.y = t * 0.012

      gates.forEach((g, i) => {
        const pulse = 1 + Math.sin(t * 1.3 + i * 0.4) * 0.09
        const target = (g === hovered ? 1.85 : 1) * pulse
        g.scale.lerp(new THREE.Vector3(target, target, target).multiplyScalar(g.userData.base / 0.135), 0.18)
      })

      driftMotes(dust, t, 0.2, 0.2)
    },
  }
}
