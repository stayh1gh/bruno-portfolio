import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useReducedMotion } from 'motion/react'
import { DOT_BLENDING, DOT_COLOR, DOT_FRAGMENT, seeded } from '../dots'

/**
 * The space behind Option F, in dots: a sparse field of stars and, in F1, one spiral galaxy in
 * the hero. A fixed full-screen canvas behind all the content (one WebGL draw call).
 *
 * - Intro: when `go` turns true every dot bursts out of the centre of the screen (where the
 *   loader's single dot was) to its place.
 * - The stars drift slowly with the scroll and wrap around, so they never run out.
 * - The galaxy turns slowly, leans toward the cursor, and fades away as the hero scrolls off, so
 *   it never sits behind the text further down.
 * - Dots near the cursor drift away from it and back.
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
  attribute vec4 aMeta; // kind (0 star, 1 galaxy), brightness, size, random
  varying float vA;

  vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
  vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }

  void main() {
    float lum = aMeta.y;
    float rnd = aMeta.w;
    vec2 s = aCenter;

    if (aMeta.x < 0.5) {
      float depth = aLocal.z;
      lum *= 0.7 + 0.3 * sin(uTime * (0.6 + rnd * 1.8) + rnd * 50.0);
      s.y = mod(s.y - uScroll * (0.05 + 0.18 * depth), uWrap) - uWrap * 0.1;
      s -= uLean * 26.0 * depth;
    } else {
      vec3 p = rotZ(aLocal, uTime * 0.035);
      p = rotX(p, 1.05 + uLean.y * 0.3);
      p = rotZ(p, -0.38 + uLean.x * 0.35);
      s += p.xy;
      s.y -= uScroll * 0.3;
      lum *= 1.0 - smoothstep(uView.y * 0.15, uView.y * 0.75, uScroll); // gone before the next section
    }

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

function build(vw: number, vh: number, withGalaxy: boolean) {
  const center: number[] = []
  const local: number[] = []
  const meta: number[] = []
  const rand = seeded(20261130)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
  const small = () => 0.5 + rand() * 0.4
  const wrap = vh * 1.3

  const stars = Math.round((vw * wrap) / 3600)
  for (let i = 0; i < stars; i++) {
    const big = rand() < 0.1
    center.push(rand() * vw * 1.06 - vw * 0.03, rand() * wrap)
    local.push(0, 0, rand())
    meta.push(0, big ? 0.7 + rand() * 0.3 : 0.2 + rand() * 0.35, big ? 1.2 + rand() * 0.7 : small(), rand())
  }

  if (withGalaxy) {
    // Upper right of the hero on wide screens, upper middle on narrow ones: clear of the headline.
    const wide = vw >= 1024
    const g = wide ? { x: vw * 0.68, y: vh * 0.36, r: Math.min(vw * 0.25, vh * 0.4) } : { x: vw * 0.56, y: vh * 0.3, r: Math.min(vw * 0.44, vh * 0.26) }
    const n = Math.round(Math.min(11000, (g.r * g.r) / 6.5))
    for (let i = 0; i < n; i++) {
      const pick = rand()
      let r: number
      let a: number
      let lum: number
      if (pick < 0.2) {
        // bright core
        r = Math.abs(gauss()) * 0.1 * g.r
        a = rand() * Math.PI * 2
        lum = 0.7 + rand() * 0.3
      } else if (pick < 0.84) {
        // two arms that thin out
        const t = Math.pow(rand(), 0.8)
        r = g.r * (0.1 + 0.9 * t) + gauss() * g.r * 0.035 * (0.6 + t)
        a = (rand() < 0.5 ? 0 : Math.PI) + t * 3.9 + gauss() * 0.11
        lum = (0.85 - 0.5 * t) * (0.7 + rand() * 0.6)
      } else {
        // faint haze between the arms
        r = Math.sqrt(rand()) * g.r
        a = rand() * Math.PI * 2
        lum = 0.14 + rand() * 0.18
      }
      const z = gauss() * g.r * 0.035 * Math.exp(-r / (g.r * 0.5))
      center.push(g.x, g.y)
      local.push(Math.cos(a) * r, Math.sin(a) * r, z)
      meta.push(1, Math.min(1, lum), rand() < 0.07 ? 1.1 + rand() * 0.6 : 0.55 + rand() * 0.4, rand())
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((meta.length / 4) * 3), 3))
  geo.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(center), 2))
  geo.setAttribute('aLocal', new THREE.BufferAttribute(new Float32Array(local), 3))
  geo.setAttribute('aMeta', new THREE.BufferAttribute(new Float32Array(meta), 4))
  return { geo, wrap }
}

export function DotField({ galaxy, go }: { galaxy: boolean; go: boolean }) {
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
      const b = build(vw, vh, galaxy)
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
  }, [reduce, galaxy])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full" />
}
