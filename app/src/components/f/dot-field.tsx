import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useReducedMotion } from 'motion/react'
import { DOT_BLENDING, DOT_COLOR, DOT_FRAGMENT, seeded } from '../dots'

/**
 * The space behind the page, in dots: a sparse field of stars. A fixed full-screen canvas behind
 * all the content (one WebGL draw call).
 *
 * - Intro: when `go` turns true every star bursts out of the centre of the screen (where the
 *   loader's single dot was) to its place.
 * - The stars drift slowly with the scroll and wrap around, so they never run out, and shift a
 *   little against the cursor.
 * - Stars near the cursor drift away from it and back.
 */

const vertex = /* glsl */ `
  uniform vec2 uView;
  uniform float uDpr;
  uniform float uTime;
  uniform float uGo;
  uniform float uScroll; // px
  uniform float uWrap;   // px: the stars repeat over this height
  uniform vec2 uLean;    // smoothed cursor offset from the centre, -0.5 … 0.5
  uniform vec2 uMouse;
  uniform float uMouseOn;
  uniform float uDot;
  attribute vec2 aCenter;
  attribute vec3 aLocal;
  attribute vec4 aMeta; // (unused), brightness, size, random
  varying float vA;

  void main() {
    float lum = aMeta.y;
    float rnd = aMeta.w;
    vec2 s = aCenter;

    float depth = aLocal.z;
    lum *= 0.7 + 0.3 * sin(uTime * (0.6 + rnd * 1.8) + rnd * 50.0);
    s.y = mod(s.y - uScroll * (0.05 + 0.18 * depth), uWrap) - uWrap * 0.1;
    s -= uLean * 26.0 * depth;

    // Dots drift away from the cursor.
    vec2 md = s - uMouse;
    float mdist = length(md);
    float push = uMouseOn * (1.0 - smoothstep(0.0, 130.0, mdist));
    s += (mdist > 0.001 ? md / mdist : vec2(0.0)) * push * 26.0 * (0.5 + rnd);

    // Intro: out of the centre, the far ones a touch later.
    float b = clamp(uGo * 1.35 - rnd * 0.35, 0.0, 1.0);
    float out_ = 1.0 - pow(1.0 - b, 4.0);
    s = mix(uView * 0.5, s, out_);

    gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0);
    gl_PointSize = uDot * aMeta.z * uDpr * 2.6;
    vA = lum * smoothstep(0.0, 0.25, b);
  }
`

function build(vw: number, vh: number) {
  const center: number[] = []
  const local: number[] = []
  const meta: number[] = []
  const rand = seeded(20261130)
  const small = () => 0.5 + rand() * 0.4
  const wrap = vh * 1.3

  const stars = Math.round((vw * wrap) / 3600)
  for (let i = 0; i < stars; i++) {
    const big = rand() < 0.1
    center.push(rand() * vw * 1.06 - vw * 0.03, rand() * wrap)
    local.push(0, 0, rand())
    meta.push(0, big ? 0.7 + rand() * 0.3 : 0.2 + rand() * 0.35, big ? 1.2 + rand() * 0.7 : small(), rand())
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((meta.length / 4) * 3), 3))
  geo.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(center), 2))
  geo.setAttribute('aLocal', new THREE.BufferAttribute(new Float32Array(local), 3))
  geo.setAttribute('aMeta', new THREE.BufferAttribute(new Float32Array(meta), 4))
  return { geo, wrap }
}

export function DotField({ go }: { go: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduce = !!useReducedMotion()
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  }, [go])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
    } catch {
      return // no WebGL: the page simply has no stars
    }
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const uniforms = {
      uView: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uTime: { value: 0 },
      uGo: { value: reduce ? 1 : 0 },
      uScroll: { value: 0 },
      uWrap: { value: 1 },
      uLean: { value: new THREE.Vector2() },
      uMouse: { value: new THREE.Vector2(-9999, -9999) },
      uMouseOn: { value: 0 },
      uDot: { value: 2.4 },
      uColor: { value: DOT_COLOR },
    }
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: DOT_FRAGMENT, ...DOT_BLENDING })
    const points = new THREE.Points(new THREE.BufferGeometry(), material)
    points.frustumCulled = false
    scene.add(points)

    // Rebuild when the width changes, or the height by more than a phone's address bar.
    const built = { vw: 0, vh: 0 }
    const fit = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      renderer.setPixelRatio(dpr)
      renderer.setSize(vw, vh, false)
      uniforms.uView.value.set(vw, vh)
      uniforms.uDpr.value = dpr
      uniforms.uDot.value = vw >= 1024 ? 2.4 : 2
      if (vw === built.vw && Math.abs(vh - built.vh) < 150) return
      Object.assign(built, { vw, vh })
      const b = build(vw, vh)
      points.geometry.dispose()
      points.geometry = b.geo
      uniforms.uWrap.value = b.wrap
    }
    fit()
    let fitT = 0
    const refit = () => {
      window.clearTimeout(fitT)
      fitT = window.setTimeout(fit, 200)
    }
    window.addEventListener('resize', refit)

    const pointer = { x: -9999, y: -9999, on: 0, nx: 0, ny: 0 }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.on = 1
      pointer.nx = e.clientX / window.innerWidth - 0.5
      pointer.ny = e.clientY / window.innerHeight - 0.5
    }
    const onLeave = () => (pointer.on = 0)
    if (!reduce) {
      window.addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('pointerleave', onLeave)
    }

    let raf = 0
    let running = false
    let last = performance.now()
    let time = 0
    let goAt = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += dt
      if (goRef.current && !goAt) goAt = now
      uniforms.uGo.value = reduce ? 1 : goAt ? Math.min(1, (now - goAt) / 2600) : 0
      uniforms.uTime.value = reduce ? 0 : time
      uniforms.uScroll.value = window.scrollY
      const k = 1 - Math.pow(0.02, dt)
      const lean = uniforms.uLean.value
      lean.x += (pointer.nx - lean.x) * k
      lean.y += (pointer.ny - lean.y) * k
      const m = uniforms.uMouse.value
      const km = 1 - Math.pow(0.0015, dt)
      if (pointer.on) {
        m.x = m.x < -9000 ? pointer.x : m.x + (pointer.x - m.x) * km
        m.y = m.y < -9000 ? pointer.y : m.y + (pointer.y - m.y) * km
      }
      uniforms.uMouseOn.value += (pointer.on - uniforms.uMouseOn.value) * km
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    start()

    return () => {
      stop()
      window.clearTimeout(fitT)
      window.removeEventListener('resize', refit)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVis)
      points.geometry.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, [reduce])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full" />
}
