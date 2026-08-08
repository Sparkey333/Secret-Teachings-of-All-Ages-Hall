/**
 * Shared geometry/material builders.
 *
 * Every visual archetype is assembled from these so the twenty-three scenes
 * read as one visual system rather than twenty-three unrelated demos.
 */

import * as THREE from 'three'
import { dotTexture, glyphTexture, rng } from './palette.js'

/** A flat ring outline in the XY plane. */
export function ringLine(radius, color, { segments = 128, opacity = 0.5, width = 1 } = {}) {
  const pts = []
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, linewidth: width })
  return new THREE.Line(geo, mat)
}

/** A closed polygon outline with `sides` vertices. */
export function polygonLine(radius, sides, color, { opacity = 0.6, rotation = 0 } = {}) {
  const pts = []
  for (let i = 0; i <= sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
}

/** Every chord between the vertices of a regular polygon — the "star" figures. */
export function chordWeb(radius, points, color, { opacity = 0.25, skip = 1 } = {}) {
  const verts = []
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2 - Math.PI / 2
    verts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
  }
  const pts = []
  for (let i = 0; i < points; i++) {
    for (let j = i + skip; j < points; j += 1) {
      pts.push(verts[i], verts[j])
    }
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  return new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  )
}

/** A glowing node: emissive sphere plus a soft sprite halo. */
export function node(radius, color, { glow = 1.5, halo = 3 } = {}) {
  const g = new THREE.Group()
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: glow,
      roughness: 0.35,
      metalness: 0.25,
    }),
  )
  g.add(core)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: dotTexture(),
      color,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sprite.scale.setScalar(radius * halo * 2)
  g.add(sprite)
  g.userData.core = core
  g.userData.halo = sprite
  return g
}

/** A billboarded Unicode glyph. */
export function glyph(char, scale, color = '#e8e2d4', opacity = 0.95) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glyphTexture(char, color),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  sprite.scale.setScalar(scale)
  return sprite
}

/** A drifting particle field filling a sphere of `radius`. */
export function motes(count, radius, color, { seed = 7, size = 0.055, opacity = 0.6 } = {}) {
  const rand = rng(seed)
  const pos = new Float32Array(count * 3)
  const drift = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    // Rejection-free spherical sampling, biased outward for a shell feel.
    const u = rand() * 2 - 1
    const t = rand() * Math.PI * 2
    const r = radius * (0.35 + 0.65 * Math.cbrt(rand()))
    const s = Math.sqrt(1 - u * u)
    pos[i * 3] = Math.cos(t) * s * r
    pos[i * 3 + 1] = Math.sin(t) * s * r
    pos[i * 3 + 2] = u * r
    drift[i] = rand() * Math.PI * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: dotTexture(),
      color,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  )
  points.userData.base = pos.slice()
  points.userData.drift = drift
  return points
}

/** Animate a `motes` field: gentle vertical breathing. */
export function driftMotes(points, t, amp = 0.12, speed = 0.4) {
  const attr = points.geometry.getAttribute('position')
  const base = points.userData.base
  const drift = points.userData.drift
  for (let i = 0; i < drift.length; i++) {
    attr.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * speed + drift[i]) * amp
  }
  attr.needsUpdate = true
}

/** A torus used as a solid brass band. */
export function band(radius, thickness, color, { opacity = 0.9, metal = 0.85 } = {}) {
  return new THREE.Mesh(
    new THREE.TorusGeometry(radius, thickness, 12, 96),
    new THREE.MeshStandardMaterial({
      color,
      metalness: metal,
      roughness: 0.3,
      emissive: color,
      emissiveIntensity: 0.16,
      transparent: opacity < 1,
      opacity,
    }),
  )
}

/** A straight line segment between two points. */
export function segment(a, b, color, opacity = 0.4) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b])
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
}

/** Translucent shell, for vessels and auras. */
export function shell(geometry, color, opacity = 0.13) {
  return new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      color,
      transparent: true,
      opacity,
      roughness: 0.08,
      metalness: 0,
      transmission: 0.65,
      thickness: 0.6,
      side: THREE.DoubleSide,
    }),
  )
}

/** Wireframe of any geometry, as thin bright edges. */
export function edges(geometry, color, opacity = 0.75) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  )
}

/** Dispose an object tree's GPU resources. Shared textures are left alone. */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    for (const m of mats) m.dispose()
  })
}
