import * as THREE from 'three'
import { facing, type LatLng } from './geo'

/**
 * What every globe style shares: how the globe is framed on screen and how it turns.
 */

/**
 * The globe's radius on screen, in CSS pixels: a ball seen from a distance (its full width is 84%
 * of the screen's height), not a horizon. Narrow screens limit it so the curve still fits.
 */
export function screenRadius(w: number, h: number) {
  return Math.min(h * 0.42, w * 0.6)
}

/**
 * Point the camera at a unit globe so it shows `screenRadius` big, then shift the view so the
 * globe's centre sits on the bottom edge: only the top half shows, with a level horizon.
 */
export function frameCamera(cam: THREE.PerspectiveCamera, w: number, h: number) {
  frameAt(cam, w, h, screenRadius(w, h), h)
}

/** Point the camera at a unit globe so it shows `radiusPx` big, its centre `centreY` px from the top (centred across). */
export function frameAt(cam: THREE.PerspectiveCamera, w: number, h: number, radiusPx: number, centreY: number) {
  cam.aspect = w / h
  const half = Math.tan((cam.fov * Math.PI) / 360)
  const angular = Math.atan((radiusPx / (h / 2)) * half)
  cam.position.set(0, 0, 1 / Math.sin(angular))
  cam.lookAt(0, 0, 0)
  cam.setViewOffset(w, h, 0, -(centreY - h / 2), w, h)
  cam.updateProjectionMatrix()
}

/** The whole globe, centred, its radius 44% of the shorter side (room for a halo around it). */
export function frameSolo(cam: THREE.PerspectiveCamera, w: number, h: number) {
  const radiusPx = Math.min(w, h) * 0.44
  cam.aspect = w / h
  const half = Math.tan((cam.fov * Math.PI) / 360)
  const angular = Math.atan((radiusPx / (h / 2)) * half)
  cam.position.set(0, 0, 1 / Math.sin(angular))
  cam.lookAt(0, 0, 0)
  cam.clearViewOffset()
  cam.updateProjectionMatrix()
}

/**
 * The globe's turn: `yaw` around its axis, `pitch` tipping it toward the viewer. Dragging sets
 * targets the drawn values ease to; a flick keeps it turning for a moment.
 *
 * Use: put the globe inside `rig.tilt`, call `bind(canvas)` once and `update(dt)` every frame.
 */
export class GlobeRig {
  readonly tilt = new THREE.Group() // pitch
  readonly spin = new THREE.Group() // yaw
  yaw = 0
  pitch = 0
  yawTarget = 0
  pitchTarget = 0
  /** Turn on its own at this speed (radians per second) until the first touch. */
  idle = 0
  private velocity = 0
  private dragging = false
  private lastX = 0
  private lastY = 0
  private lastT = 0
  private reduce: boolean

  constructor(start: LatLng, lift: number, reduce: boolean) {
    this.reduce = reduce
    const f = facing(start, lift)
    this.yaw = this.yawTarget = f.yaw
    this.pitch = this.pitchTarget = f.pitch
    this.tilt.add(this.spin)
  }

  /** Drag to turn. Returns a function that unbinds. */
  bind(el: HTMLElement): () => void {
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      this.dragging = true
      this.idle = 0
      this.velocity = 0
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.lastT = performance.now()
      el.setPointerCapture(e.pointerId)
      el.style.cursor = 'grabbing'
    }
    const move = (e: PointerEvent) => {
      if (!this.dragging) return
      const now = performance.now()
      const dx = e.clientX - this.lastX
      const dy = e.clientY - this.lastY
      // Dragging one globe-radius turns the globe about a radian.
      const k = 1 / screenRadius(window.innerWidth, window.innerHeight)
      this.yawTarget += dx * k
      this.pitchTarget = Math.min(1.2, Math.max(-1.2, this.pitchTarget + dy * k * 0.6))
      this.velocity = (dx * k) / Math.max(1, now - this.lastT) // radians per ms
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.lastT = now
    }
    const up = (e: PointerEvent) => {
      if (!this.dragging) return
      this.dragging = false
      el.releasePointerCapture(e.pointerId)
      el.style.cursor = 'grab'
      if (performance.now() - this.lastT > 80 || this.reduce) this.velocity = 0
    }
    el.style.cursor = 'grab'
    el.style.touchAction = 'pan-y' // vertical swipes still scroll the page on phones
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }

  update(dt: number) {
    if (!this.dragging && Math.abs(this.velocity) > 1e-6) {
      this.yawTarget += this.velocity * dt * 1000
      this.velocity *= Math.pow(0.04, dt)
    }
    this.yawTarget += this.idle * dt
    const ease = this.reduce ? 1 : 1 - Math.pow(0.0015, dt)
    this.yaw += (this.yawTarget - this.yaw) * ease
    this.pitch += (this.pitchTarget - this.pitch) * ease
    this.spin.rotation.y = this.yaw
    this.tilt.rotation.x = this.pitch
  }
}
