import * as THREE from 'three'
import { type LatLng } from './geo'
import { GlobeRig, frameCamera } from './globe-rig'

/**
 * The earth as pixel art: a real 3D globe, drawn small and blown up into crisp square pixels, in a
 * handful of flat colours. Light and shade come from ordered dithering (a fixed 4×4 pattern of
 * thresholds), so the shading reads as denser or sparser dots, like an old game.
 *
 * How: the canvas's own resolution is the window divided by the pixel size (`px`); CSS stretches
 * it back with `image-rendering: pixelated`, an exact multiple so every pixel is the same size.
 * Every shader outputs one of the palette colours and nothing in between.
 *
 * Layers: land and ocean (a land/water mask, NASA), city lights on the night side (NASA Black
 * Marble), thick clouds, a dithered blue halo around the edge, and pixel stars.
 */

export type PixelEarthOptions = {
  start: LatLng
  lift?: number
  reducedMotion?: boolean
  onReady?: () => void
}

const TEX = '/textures/earth'

// Palette, as written (sRGB). Passed to the shaders untouched so the colours on screen are exact.
const PALETTE = {
  ocean: ['#04060d', '#0b1233', '#1a2a86', '#3d63ff'],
  land: ['#0a0d16', '#27304b', '#7d8cad', '#d2ddf2'],
  cloud: '#ffffff',
  lights: '#ffcb6e',
  rim: '#9cc0ff',
  halo: ['#14207a', '#3d63ff'],
  star: '#c9d6ee',
}

// The sun, in view space: up and to the left, a little in front.
const SUN = new THREE.Vector3(-0.85, 0.45, 0.45).normalize()

const raw = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** Ordered dithering: a threshold 0…1 for each screen pixel, repeating every 4×4. */
const BAYER = /* glsl */ `
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float dither() { return bayer4(gl_FragCoord.xy) + 0.03125; }
  // Four colours, light 0…1: between two steps, the dither picks one or the other.
  vec3 ramp(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float l, float t) {
    float x = clamp(l, 0.0, 1.0) * 3.0;
    float i = floor(x);
    if (x - i > t) i += 1.0;
    return i < 0.5 ? c0 : i < 1.5 ? c1 : i < 2.5 ? c2 : c3;
  }
`

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const surfaceFragment = /* glsl */ `
  uniform sampler2D uOcean;
  uniform sampler2D uNight;
  uniform vec3 uSun;
  uniform vec3 uO0; uniform vec3 uO1; uniform vec3 uO2; uniform vec3 uO3;
  uniform vec3 uL0; uniform vec3 uL1; uniform vec3 uL2; uniform vec3 uL3;
  uniform vec3 uLights;
  uniform vec3 uRim;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  ${BAYER}

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    float ndl = dot(n, uSun);
    float t = dither();
    bool water = texture2D(uOcean, vUv).r > 0.5;

    vec3 col;
    if (water) {
      // Oceans: a long, soft fall-off, so most of the sea is a field of dots; a sun glint on top.
      float l = smoothstep(-0.25, 1.0, ndl);
      float glint = pow(max(dot(n, normalize(uSun + v)), 0.0), 140.0);
      col = ramp(uO0, uO1, uO2, uO3, l * 0.74 + glint * 0.35, t);
    } else {
      // Land: solid where the sun is high, dithering down toward the terminator.
      float l = smoothstep(-0.15, 0.8, ndl);
      col = ramp(uL0, uL1, uL2, uL3, l, t);
    }

    // City lights where the sun has gone.
    float dark = 1.0 - smoothstep(-0.2, 0.05, ndl);
    float lights = texture2D(uNight, vUv).r;
    if (lights * dark * 1.6 > t + 0.15) col = uLights;

    // A bright dithered rim on the day side: the atmosphere seen edge-on.
    float rim = pow(1.0 - max(dot(n, v), 0.0), 4.5);
    if (rim * smoothstep(-0.1, 0.5, ndl) * 0.95 > t) col = uRim;

    gl_FragColor = vec4(col, 1.0);
  }
`

const cloudFragment = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  ${BAYER}
  void main() {
    // Only the thick clouds, as sparse dots, and only where it's day: the map should still read.
    float a = texture2D(uClouds, vUv).r;
    float lit = smoothstep(-0.05, 0.5, dot(normalize(vNormal), uSun));
    float d = smoothstep(0.4, 0.9, a) * lit * 0.85;
    if (d <= dither()) discard;
    gl_FragColor = vec4(uColor, 1.0);
  }
`

const haloFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uInner;
  uniform vec3 uOuter;
  uniform float uEdge; // dot(n, v) where the shell meets the planet's edge
  varying vec3 vNormal;
  varying vec3 vView;
  ${BAYER}
  void main() {
    // The inside of a shell a little bigger than the planet: strongest hugging the planet's
    // edge, gone at the shell's own edge, stronger on the day side.
    vec3 n = normalize(vNormal);
    float g = clamp(dot(n, normalize(vView)) / uEdge, 0.0, 1.0);
    float day = smoothstep(-0.5, 0.5, dot(n, uSun));
    float s = pow(g, 3.0) * (0.12 + 0.6 * day);
    float t = dither();
    if (s <= t) discard;
    gl_FragColor = vec4(s > t + 0.4 ? uOuter : uInner, 1.0);
  }
`

const starVertex = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  varying float vOn;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    // A few blink off now and then.
    vOn = step(-0.85, sin(uTime * (0.3 + aSeed) + aSeed * 60.0));
  }
`

const starFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vOn;
  void main() {
    if (vOn < 0.5) discard;
    gl_FragColor = vec4(uColor, 1.0);
  }
`

export class PixelEarth {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  private rig: GlobeRig
  private clouds: THREE.Mesh
  private starMat: THREE.ShaderMaterial
  private reduce: boolean
  private canvas: HTMLCanvasElement
  private raf = 0
  private clock = new THREE.Clock()
  private cloudTurn = 0
  private disposeFns: (() => void)[] = []

  constructor(canvas: HTMLCanvasElement, opts: PixelEarthOptions) {
    this.canvas = canvas
    this.reduce = !!opts.reducedMotion
    this.rig = new GlobeRig(opts.start, opts.lift ?? 28, this.reduce)

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    // No colour conversion anywhere: the palette goes to the screen as written.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.setClearColor(0x000000, 1)
    canvas.style.imageRendering = 'pixelated'

    const manager = new THREE.LoadingManager(() => opts.onReady?.())
    const loader = new THREE.TextureLoader(manager)
    const tex = (name: string) => {
      const t = loader.load(`${TEX}/${name}`)
      t.colorSpace = THREE.NoColorSpace
      t.wrapS = THREE.RepeatWrapping
      this.disposeFns.push(() => t.dispose())
      return t
    }
    const ocean = tex('ocean.webp')
    const night = tex('night.webp')
    const cloudTex = tex('clouds.webp')

    const [o0, o1, o2, o3] = PALETTE.ocean.map(raw)
    const [l0, l1, l2, l3] = PALETTE.land.map(raw)
    const sphere = new THREE.SphereGeometry(1, 128, 64)
    const surfaceMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: surfaceFragment,
      uniforms: {
        uOcean: { value: ocean },
        uNight: { value: night },
        uSun: { value: SUN },
        uO0: { value: o0 }, uO1: { value: o1 }, uO2: { value: o2 }, uO3: { value: o3 },
        uL0: { value: l0 }, uL1: { value: l1 }, uL2: { value: l2 }, uL3: { value: l3 },
        uLights: { value: raw(PALETTE.lights) },
        uRim: { value: raw(PALETTE.rim) },
      },
    })
    const surface = new THREE.Mesh(sphere, surfaceMat)

    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: cloudFragment,
      uniforms: { uClouds: { value: cloudTex }, uSun: { value: SUN }, uColor: { value: raw(PALETTE.cloud) } },
    })
    this.clouds = new THREE.Mesh(sphere, cloudMat)
    this.clouds.scale.setScalar(1.012)

    const HALO = 1.1
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: haloFragment,
      uniforms: {
        uSun: { value: SUN },
        uInner: { value: raw(PALETTE.halo[0]) },
        uOuter: { value: raw(PALETTE.halo[1]) },
        uEdge: { value: -Math.sqrt(1 - 1 / (HALO * HALO)) },
      },
      side: THREE.BackSide,
    })
    const halo = new THREE.Mesh(new THREE.SphereGeometry(HALO, 96, 48), haloMat)

    this.rig.spin.add(surface, this.clouds)
    this.scene.add(halo, this.rig.tilt)

    this.starMat = new THREE.ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: { uTime: { value: 0 }, uColor: { value: raw(PALETTE.star) } },
    })
    this.scene.add(new THREE.Points(starGeometry(), this.starMat))

    this.disposeFns.push(() => {
      sphere.dispose()
      halo.geometry.dispose()
      surfaceMat.dispose()
      cloudMat.dispose()
      haloMat.dispose()
      this.starMat.dispose()
    })

    this.disposeFns.push(this.rig.bind(canvas))
    this.resize()
    const onResize = () => this.resize()
    window.addEventListener('resize', onResize)
    this.disposeFns.push(() => window.removeEventListener('resize', onResize))
    this.loop()
  }

  /** The size of one art pixel, in CSS pixels. */
  static pixelSize(w: number, h: number) {
    return Math.min(4, Math.max(2, Math.round(Math.min(w, h) / 280)))
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    const px = PixelEarth.pixelSize(w, h)
    const cw = Math.ceil(w / px)
    const ch = Math.ceil(h / px)
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(cw, ch, false)
    // Stretched back by an exact multiple, so every art pixel is the same size.
    this.canvas.style.width = `${cw * px}px`
    this.canvas.style.height = `${ch * px}px`
    frameCamera(this.camera, cw * px, ch * px)
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.rig.update(dt)
    if (!this.reduce) this.cloudTurn += dt / 2400
    this.clouds.rotation.y = this.cloudTurn * Math.PI * 2
    this.starMat.uniforms.uTime.value = this.reduce ? 0 : this.clock.elapsedTime
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.disposeFns.forEach((f) => f())
    this.renderer.dispose()
  }
}

/** Stars on a far sphere: one art pixel each, a few of them two. */
function starGeometry() {
  const n = 1400
  const pos = new Float32Array(n * 3)
  const size = new Float32Array(n)
  const seed = new Float32Array(n)
  let s = 20261204
  const rand = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    do v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
    while (v.lengthSq() > 1 || v.lengthSq() < 0.01)
    v.normalize().multiplyScalar(60)
    pos.set([v.x, v.y, v.z], i * 3)
    size[i] = rand() < 0.08 ? 2 : 1
    seed[i] = rand()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  return g
}
