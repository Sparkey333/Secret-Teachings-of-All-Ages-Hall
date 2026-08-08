/**
 * The rendering engine.
 *
 * One renderer, one camera, one animation loop for the whole app. Scenes are
 * swapped in and out; the loop calls `update(t, dt)` on whatever is mounted and
 * applies a gentle parallax driven by pointer position.
 */

import * as THREE from 'three'
import { disposeTree } from './builders.js'

export class Engine {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(0x07060c, 1)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x07060c, 0.028)

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400)
    this.camera.position.set(0, 0, 16)

    this.rig = new THREE.Group()
    this.scene.add(this.rig)

    this.#lights()

    this.current = null
    this.elapsed = 0
    this.last = performance.now()
    this.pointer = new THREE.Vector2()
    this.parallax = new THREE.Vector2()
    this.spin = 0
    this.spinTarget = 0
    this.zoom = 16
    this.zoomTarget = 16
    this.paused = false
    this.quality = 1

    this.#bind()
    this.resize()
    this.renderer.setAnimationLoop(this.#frame)
  }

  #lights() {
    this.scene.add(new THREE.AmbientLight(0x6a6480, 0.55))

    const key = new THREE.DirectionalLight(0xffe6bd, 1.35)
    key.position.set(5, 7, 9)
    this.scene.add(key)

    const rim = new THREE.DirectionalLight(0x7f8fd9, 0.7)
    rim.position.set(-7, -3, -6)
    this.scene.add(rim)

    this.pulse = new THREE.PointLight(0xd9a94a, 1.6, 60, 2)
    this.pulse.position.set(0, 0, 6)
    this.scene.add(this.pulse)
  }

  #bind() {
    this.onResize = () => this.resize()
    window.addEventListener('resize', this.onResize, { passive: true })

    this.onPointer = (e) => {
      const t = e.touches?.[0] ?? e
      this.pointer.set(
        (t.clientX / window.innerWidth) * 2 - 1,
        -(t.clientY / window.innerHeight) * 2 + 1,
      )
    }
    window.addEventListener('pointermove', this.onPointer, { passive: true })

    this.onVisibility = () => {
      this.paused = document.hidden
      // Reset the timestamp so returning to the tab does not jump the clock.
      if (!this.paused) this.last = performance.now()
    }
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    // Cap DPR: these scenes are fill-rate bound and 3x buys nothing visible.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Offset the viewport centre so the scene clears the side panel. */
  setViewOffset(fraction = 0) {
    const w = window.innerWidth
    const h = window.innerHeight
    if (!fraction) {
      this.camera.clearViewOffset()
    } else {
      this.camera.setViewOffset(w, h, Math.round(w * fraction), 0, w, h)
    }
    this.camera.updateProjectionMatrix()
  }

  /** Mount a scene object: { group, update?, dispose?, distance? }. */
  mount(sceneObj) {
    this.unmount()
    this.current = sceneObj
    if (sceneObj?.group) this.rig.add(sceneObj.group)
    if (sceneObj?.distance) this.zoomTarget = sceneObj.distance
    if (sceneObj?.light) this.pulse.color.set(sceneObj.light)
    this.spinTarget = 0
    this.spin = 0
  }

  unmount() {
    if (!this.current) return
    if (this.current.group) {
      this.rig.remove(this.current.group)
      disposeTree(this.current.group)
    }
    this.current.dispose?.()
    this.current = null
  }

  #frame = () => {
    if (this.paused) return
    const now = performance.now()
    const dt = Math.min((now - this.last) / 1000, 0.06)
    this.last = now
    this.elapsed += dt
    const t = this.elapsed

    // Damped parallax and zoom.
    this.parallax.x += (this.pointer.x * 0.5 - this.parallax.x) * Math.min(1, dt * 3)
    this.parallax.y += (this.pointer.y * 0.34 - this.parallax.y) * Math.min(1, dt * 3)
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2.4)

    this.camera.position.set(this.parallax.x * 1.7, this.parallax.y * 1.3, this.zoom)
    this.camera.lookAt(0, 0, 0)

    this.rig.rotation.y = this.parallax.x * 0.16
    this.rig.rotation.x = -this.parallax.y * 0.12

    this.pulse.intensity = 1.35 + Math.sin(t * 1.1) * 0.3

    this.current?.update?.(t, dt, this.pointer)
    this.renderer.render(this.scene, this.camera)
  }

  destroy() {
    this.renderer.setAnimationLoop(null)
    this.unmount()
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('pointermove', this.onPointer)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.renderer.dispose()
  }
}
