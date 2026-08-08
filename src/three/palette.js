import * as THREE from 'three'

/** Named palettes, keyed to the eight spheres. */
export const PALETTES = {
  bone: { key: 0xcfc9ba, accent: 0xe8e2d4, deep: 0x3a3730, glow: 0xfffaf0 },
  gold: { key: 0xe7b855, accent: 0xf5d38a, deep: 0x4a3311, glow: 0xffe9b8 },
  azure: { key: 0x79b6d9, accent: 0xb6e0f5, deep: 0x11304a, glow: 0xd6f0ff },
  verdigris: { key: 0x6fbf9a, accent: 0xa9e6cb, deep: 0x123a2c, glow: 0xd4ffee },
  crimson: { key: 0xd9705e, accent: 0xf2a898, deep: 0x4a1712, glow: 0xffd6cc },
  indigo: { key: 0x8f8ae0, accent: 0xc0bcff, deep: 0x211a4a, glow: 0xe4e1ff },
  amber: { key: 0xdc9a54, accent: 0xf3c68e, deep: 0x472a0e, glow: 0xffe2bd },
  violet: { key: 0xb483d9, accent: 0xdcbcf5, deep: 0x331246, glow: 0xf1dcff },
}

export function palette(name) {
  return PALETTES[name] ?? PALETTES.gold
}

/* ------------------------------------------------------------- textures */

const glyphCache = new Map()

/**
 * Render a Unicode glyph to a canvas texture. This is how the visuals carry
 * symbolic content without shipping any image assets.
 */
export function glyphTexture(glyph, color = '#e8e2d4', size = 128) {
  const cacheKey = `${glyph}|${color}|${size}`
  if (glyphCache.has(cacheKey)) return glyphCache.get(cacheKey)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)
  ctx.font = `${Math.floor(size * 0.66)}px "Iowan Old Style", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = color
  ctx.shadowBlur = size * 0.14
  ctx.fillStyle = color
  ctx.fillText(glyph, size / 2, size * 0.54)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  glyphCache.set(cacheKey, tex)
  return tex
}

let softDot = null
/** A radial-falloff dot, used for every particle system in the project. */
export function dotTexture() {
  if (softDot) return softDot
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  softDot = new THREE.CanvasTexture(canvas)
  softDot.colorSpace = THREE.SRGBColorSpace
  return softDot
}

/* -------------------------------------------------------------- helpers */

export function hexToColor(hex) {
  return new THREE.Color(hex)
}

/** Deterministic PRNG so every chapter's scene is stable across reloads. */
export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}
