import * as THREE from 'three'

/**
 * A small ringed planet for the footer view: banded like a gas giant, lit from the left, its night
 * side and its ring drawn in the same halftone dots as the earth. It has its own scene and a camera
 * measured in screen pixels, drawn over the sky after the earth, so it sits wherever the page puts
 * it (`place`) whatever the earth's framing. `show` slides it in from the right edge, or out.
 */

const vertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const bodyFragment = (dither: string) => /* glsl */ `
  uniform vec3 uBandA;
  uniform vec3 uBandB;
  uniform vec3 uShade;
  uniform vec3 uLight;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  ${dither}
  void main() {
    vec3 n = normalize(vNormal);
    float t = thr();
    // Bands across the latitudes, gently wavy and drifting.
    float b = 0.5 + 0.5 * sin(vPos.y * 13.0 + 0.7 * sin(vPos.x * 3.0 + vPos.z * 2.0 + uTime * 0.08));
    vec3 lit = b > fract(t + 0.37) ? uBandA : uBandB;
    float l = smoothstep(-0.05, 0.75, dot(n, normalize(uLight)));
    gl_FragColor = vec4(grain(l > t ? lit : uShade), 1.0);
  }
`

const ringFragment = (dither: string) => /* glsl */ `
  uniform vec3 uRing;
  uniform float uInner;
  uniform float uOuter;
  varying vec3 vPos;
  ${dither}
  void main() {
    float r = (length(vPos.xy) - uInner) / (uOuter - uInner); // 0 inner edge … 1 outer edge
    // A few rings of different strengths, with a gap, fading at both edges.
    float tone = (0.55 + 0.35 * sin(r * 26.0)) * smoothstep(0.0, 0.12, r) * smoothstep(1.0, 0.75, r);
    tone *= 1.0 - 0.8 * smoothstep(0.42, 0.46, r) * smoothstep(0.56, 0.52, r);
    if (tone * 0.85 <= thr()) discard;
    gl_FragColor = vec4(grain(uRing), 1.0);
  }
`

const INNER = 1.45
const OUTER = 2.25

export class Planet {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000)
  private group = new THREE.Group()
  private body: THREE.Mesh
  private mats: THREE.ShaderMaterial[] = []
  private time = { value: 0 }
  private spot = { x: 0, y: 0, r: 1 } // centre (px from the top left) and radius, px
  private size = { w: 1, h: 1 }
  private slide = { t: 0, from: 0, to: 0, start: 0 } // 0 = off to the right, 1 = in place
  private reduce: boolean

  /** `dither` is the earth's dither chunk; `shared` its uniforms for it (so the dots match). */
  constructor(dither: string, shared: Record<string, THREE.IUniform>, raw: (hex: string) => THREE.Vector3, reduce: boolean) {
    this.reduce = reduce
    const bodyMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: bodyFragment(dither),
      uniforms: {
        ...shared,
        uTime: this.time,
        uBandA: { value: raw('#e9cfa6') },
        uBandB: { value: raw('#c58f6a') },
        uShade: { value: raw('#1c2350') },
        uLight: { value: new THREE.Vector3(-0.75, 0.35, 0.55) },
      },
    })
    this.body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), bodyMat)
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: ringFragment(dither),
      uniforms: { ...shared, uRing: { value: raw('#d8c4a2') }, uInner: { value: INNER }, uOuter: { value: OUTER } },
      side: THREE.DoubleSide,
    })
    const ring = new THREE.Mesh(new THREE.RingGeometry(INNER, OUTER, 160, 1), ringMat)
    ring.rotation.x = -Math.PI * 0.42 // seen nearly edge-on, the near side below the planet
    this.mats = [bodyMat, ringMat]
    this.group.add(this.body, ring)
    this.group.rotation.z = 0.32 // the whole planet tipped
    this.scene.add(this.group)
  }

  /** Where it sits: its centre in px from the top left, and its radius in px (the ring goes ~2.2× out). */
  place(x: number, y: number, r: number) {
    this.spot = { x, y, r }
    this.layout()
  }

  /** `instant`: straight there (or gone), no slide. */
  show(on: boolean, now: number, instant = false) {
    const to = on ? 1 : 0
    if (this.slide.to === to && (!instant || this.slide.t === to)) return
    this.slide = { t: this.slide.t, from: this.slide.t, to, start: now }
    if (this.reduce || instant) {
      this.slide.t = to
      this.layout() // update() only lays it out while it slides
    }
  }

  get visible() {
    return this.slide.t > 0
  }

  resize(w: number, h: number) {
    this.size = { w, h }
    Object.assign(this.camera, { left: 0, right: w, top: h, bottom: 0 })
    this.camera.position.set(0, 0, 1000)
    this.camera.updateProjectionMatrix()
    this.layout()
  }

  update(now: number, dt: number) {
    const s = this.slide
    if (s.t !== s.to) {
      const k = Math.min(1, (now - s.start) / 1.6)
      const e = 1 - Math.pow(1 - k, 3) // ease out
      s.t = k >= 1 ? s.to : s.from + (s.to - s.from) * e
      this.layout()
    }
    if (!this.reduce) {
      this.time.value = now
      this.body.rotation.y += dt * 0.06
    }
  }

  private layout() {
    const { x, y, r } = this.spot
    const off = this.size.w + r * OUTER // just past the right edge
    const cx = off + (x - off) * this.slide.t
    this.group.position.set(cx, this.size.h - y, 0)
    this.group.scale.setScalar(r)
  }

  dispose() {
    this.body.geometry.dispose()
    this.group.children.forEach((c) => (c as THREE.Mesh).geometry.dispose())
    this.mats.forEach((m) => m.dispose())
  }
}
