import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type LatLng } from './geo'
import { GlobeRig, frameCamera } from './globe-rig'
import { Stars } from './stars'

/**
 * The earth, low-poly: a geodesic sphere of flat triangles, each painted one muted earth colour,
 * lit by a single sun so every facet catches the light a little differently.
 *
 * - Land and sea come from NASA's maps, read once on load: each triangle looks at the map under
 *   its centre and becomes sea, ice, desert, dry grass, grassland, forest or rock.
 * - Land stands a little above the sea (rock and ice a bit higher), with walls along every step,
 *   so coastlines are small cliffs.
 * - Sea right off a coast is a lighter blue; the sea is a touch glossier than the land.
 * - Clouds are small clusters of low-poly puffs floating above the thickest real clouds.
 * - A soft blue atmosphere glows around the edge; soft stars behind.
 */

export type PolyEarthOptions = {
  start: LatLng
  lift?: number
  reducedMotion?: boolean
  onReady?: () => void
}

/** How finely the sphere is cut: the icosahedron's edges are split into this many + 1 pieces. */
const DETAIL = 30

/** How far corners stray up or down, as a share of the radius (see `bump`). */
const BUMP = 0.009

const TEX = '/textures/earth'

// The sun, in view space: up and to the left, a little in front.
const SUN = new THREE.Vector3(-1.0, 0.55, 0.65).normalize()

type Kind = 'sea' | 'coast' | 'ice' | 'desert' | 'dry' | 'grass' | 'forest' | 'rock'

/** Muted earth colours, and how high each kind stands (the sea is 1). */
const LOOK: Record<Kind, { color: string; height: number }> = {
  sea: { color: '#56768f', height: 1 },
  coast: { color: '#7596a8', height: 1 },
  ice: { color: '#e6e9e4', height: 1.016 },
  desert: { color: '#d4c39d', height: 1.01 },
  dry: { color: '#b8ad83', height: 1.011 },
  grass: { color: '#96a172', height: 1.012 },
  forest: { color: '#6d8462', height: 1.013 },
  rock: { color: '#978d7d', height: 1.018 },
}

/** What each kind looks like on the NASA day map (sRGB 0–255), to sort land by its nearest. */
const MAP_SAMPLES: [Exclude<Kind, 'sea' | 'coast'>, number[]][] = [
  ['ice', [236, 239, 243]],
  ['desert', [206, 176, 130]],
  ['dry', [158, 138, 96]],
  ['grass', [98, 108, 60]],
  ['forest', [40, 62, 32]],
  ['rock', [112, 101, 86]],
]

const CLOUD = '#f3f4f1'
const GLOW = { day: new THREE.Vector3(0.55, 0.72, 0.92), night: new THREE.Vector3(0.16, 0.24, 0.42) }

const glowVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const glowFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uDay;
  uniform vec3 uNight;
  uniform float uEdge; // dot(n, v) where the shell meets the planet's edge
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // The inside of a shell a little bigger than the planet: strongest hugging the planet's edge,
    // gone at the shell's own edge, brighter on the day side.
    vec3 n = normalize(vNormal);
    float g = pow(clamp(dot(n, normalize(vView)) / uEdge, 0.0, 1.0), 2.2);
    float day = smoothstep(-0.4, 0.6, dot(n, uSun));
    gl_FragColor = vec4(mix(uNight, uDay, day) * g * (0.25 + 0.75 * day), 1.0);
  }
`

export class PolyEarth {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  private rig: GlobeRig
  private clouds = new THREE.Group()
  private stars = new Stars()
  private reduce: boolean
  private raf = 0
  private clock = new THREE.Clock()
  private disposeFns: (() => void)[] = []
  private disposed = false

  constructor(canvas: HTMLCanvasElement, opts: PolyEarthOptions) {
    this.reduce = !!opts.reducedMotion
    this.rig = new GlobeRig(opts.start, opts.lift ?? 28, this.reduce)

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor(0x000000, 1)

    // Light: the sun, a soft fill so the night side keeps its shapes, and a faint cool rim light
    // from behind on the right.
    const sun = new THREE.DirectionalLight(0xfff6ea, 3.1)
    sun.position.copy(SUN).multiplyScalar(10)
    const fill = new THREE.AmbientLight(0xb9c6dc, 0.32)
    const rim = new THREE.DirectionalLight(0x8fb0e0, 0.5)
    rim.position.set(1, 0.2, -0.6).multiplyScalar(10)
    this.scene.add(sun, fill, rim)

    const HALO = 1.08
    const glowMat = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      uniforms: {
        uSun: { value: SUN },
        uDay: { value: GLOW.day },
        uNight: { value: GLOW.night },
        uEdge: { value: -Math.sqrt(1 - 1 / (HALO * HALO)) },
      },
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const glow = new THREE.Mesh(new THREE.SphereGeometry(HALO, 96, 48), glowMat)
    this.scene.add(glow, this.rig.tilt, this.stars.points)
    this.rig.spin.add(this.clouds)
    this.disposeFns.push(() => {
      glow.geometry.dispose()
      glowMat.dispose()
      this.stars.dispose()
    })

    // Read the maps, then build the planet.
    Promise.all([readMap(`${TEX}/day.webp`, 2048), readMap(`${TEX}/ocean.webp`, 2048), readMap(`${TEX}/clouds.webp`, 1024)])
      .then(([day, ocean, clouds]) => {
        if (this.disposed) return
        this.buildPlanet(day, ocean)
        this.buildClouds(clouds)
        opts.onReady?.()
      })
      .catch((err) => console.error('Globe maps failed to load', err))

    this.disposeFns.push(this.rig.bind(canvas))
    this.resize()
    const onResize = () => this.resize()
    window.addEventListener('resize', onResize)
    this.disposeFns.push(() => window.removeEventListener('resize', onResize))
    this.loop()
  }

  private buildPlanet(day: MapData, ocean: MapData) {
    const ico = new THREE.IcosahedronGeometry(1, DETAIL)
    const pos = ico.getAttribute('position') as THREE.BufferAttribute
    const faces = pos.count / 3

    // Each face: its corners, centre, kind.
    const corners: THREE.Vector3[][] = []
    const centres: THREE.Vector3[] = []
    const kinds: Kind[] = []
    const a = new THREE.Vector3()
    for (let f = 0; f < faces; f++) {
      const vs = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, f * 3 + k).normalize())
      const c = a.copy(vs[0]).add(vs[1]).add(vs[2]).normalize().clone()
      corners.push(vs)
      centres.push(c)
      kinds.push(classify(c, vs, day, ocean))
    }
    ico.dispose()

    // Neighbours, through shared edges.
    const key = (v: THREE.Vector3) => `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`
    // Every corner sits a hair above or below its place, the same for every face that shares it,
    // so neighbouring facets tilt a little and catch the light differently. Still watertight.
    const bump = (v: THREE.Vector3) => 1 + (hash(hashString(key(v))) - 0.5) * BUMP
    const lift = (v: THREE.Vector3, h: number) => v.clone().multiplyScalar(h * bump(v))
    const edges = new Map<string, { face: number; p: THREE.Vector3; q: THREE.Vector3 }[]>()
    for (let f = 0; f < faces; f++) {
      for (let k = 0; k < 3; k++) {
        const p = corners[f][k]
        const q = corners[f][(k + 1) % 3]
        const kp = key(p)
        const kq = key(q)
        const ek = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`
        const list = edges.get(ek)
        if (list) list.push({ face: f, p, q })
        else edges.set(ek, [{ face: f, p, q }])
      }
    }

    // Sea next to land is coast.
    for (const list of edges.values()) {
      if (list.length !== 2) continue
      const [x, y] = list
      if (kinds[x.face] === 'sea' && isLand(kinds[y.face])) kinds[x.face] = 'coast'
      if (kinds[y.face] === 'sea' && isLand(kinds[x.face])) kinds[y.face] = 'coast'
    }

    // Colours, a touch of variation per face so neighbours of one kind still read as facets.
    const colors = kinds.map((k, f) => {
      const c = new THREE.Color(LOOK[k].color)
      const jitter = 1 + (hash(f) - 0.5) * 0.07
      return c.multiplyScalar(jitter)
    })

    const sea = new Builder()
    const land = new Builder()
    for (let f = 0; f < faces; f++) {
      const h = LOOK[kinds[f]].height
      const [p, q, r] = corners[f]
      ;(isLand(kinds[f]) ? land : sea).tri(lift(p, h), lift(q, h), lift(r, h), colors[f])
    }

    // Walls along every step down, in the higher face's colour, a little darker.
    const t1 = new THREE.Vector3()
    const t2 = new THREE.Vector3()
    const out = new THREE.Vector3()
    for (const list of edges.values()) {
      if (list.length !== 2) continue
      let [hi, lo] = list
      if (LOOK[kinds[hi.face]].height < LOOK[kinds[lo.face]].height) [hi, lo] = [lo, hi]
      const hH = LOOK[kinds[hi.face]].height
      const hL = LOOK[kinds[lo.face]].height
      if (hH === hL) continue
      let p = hi.p
      let q = hi.q
      // Face the wall outward, from the higher face toward the lower one.
      out.subVectors(centres[lo.face], centres[hi.face])
      t1.subVectors(q, p)
      t2.copy(p).multiplyScalar(hH - hL)
      if (t1.cross(t2).dot(out) < 0) [p, q] = [q, p]
      const wall = colors[hi.face].clone().multiplyScalar(0.8)
      const pl = lift(p, hL)
      const ql = lift(q, hL)
      const ph = lift(p, hH)
      const qh = lift(q, hH)
      land.tri(pl, ql, qh, wall)
      land.tri(pl, qh, ph, wall)
    }

    const seaMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0 })
    const landMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 })
    const seaMesh = new THREE.Mesh(sea.geometry(), seaMat)
    const landMesh = new THREE.Mesh(land.geometry(), landMat)
    this.rig.spin.add(seaMesh, landMesh)
    this.disposeFns.push(() => {
      seaMesh.geometry.dispose()
      landMesh.geometry.dispose()
      seaMat.dispose()
      landMat.dispose()
    })
  }

  /** Puffs over the thickest clouds: each a few flattened low-poly balls. */
  private buildClouds(clouds: MapData) {
    const parts: THREE.BufferGeometry[] = []
    const ball = new THREE.IcosahedronGeometry(1, 1)
    const up = new THREE.Vector3(0, 1, 0)
    const dir = new THREE.Vector3()
    const side = new THREE.Vector3()
    const fwd = new THREE.Vector3()
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    let seed = 7
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296

    // Candidate spots spread evenly over the sphere; keep the cloudy ones.
    const N = 2400
    let puffs = 0
    for (let i = 0; i < N && puffs < 90; i++) {
      const y = 1 - (2 * (i + 0.5)) / N
      const r = Math.sqrt(1 - y * y)
      const th = i * Math.PI * (3 - Math.sqrt(5))
      dir.set(Math.cos(th) * r, y, Math.sin(th) * r)
      if (Math.abs(y) > 0.85) continue // none over the poles
      if (sample(clouds, dir) < 0.62 || rand() > 0.45) continue
      puffs++
      side.crossVectors(dir, up).normalize()
      fwd.crossVectors(side, dir).normalize()
      q.setFromUnitVectors(up, dir)
      const balls = 3 + Math.floor(rand() * 4)
      const size = 0.012 + rand() * 0.012
      for (let b = 0; b < balls; b++) {
        const along = (b - (balls - 1) / 2) * size * 1.25
        const across = (rand() - 0.5) * size
        const rb = size * (0.7 + rand() * 0.6) * (b === Math.floor(balls / 2) ? 1.25 : 1)
        p.copy(dir).multiplyScalar(1.05).addScaledVector(side, along).addScaledVector(fwd, across)
        s.set(rb, rb * 0.62, rb)
        m.compose(p, q, s)
        parts.push(ball.clone().applyMatrix4(m))
      }
    }
    ball.dispose()
    if (!parts.length) return
    const geo = mergeGeometries(parts)
    parts.forEach((g) => g.dispose())
    const mat = new THREE.MeshStandardMaterial({ color: CLOUD, flatShading: true, roughness: 1, metalness: 0 })
    this.clouds.add(new THREE.Mesh(geo, mat))
    this.disposeFns.push(() => {
      geo.dispose()
      mat.dispose()
    })
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h, false)
    this.stars.setDpr(this.renderer.getPixelRatio())
    frameCamera(this.camera, w, h)
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.rig.update(dt)
    // Clouds drift east, slowly (a full turn in about 30 minutes).
    if (!this.reduce) this.clouds.rotation.y += (dt / 1800) * Math.PI * 2
    this.stars.setTime(this.reduce ? 0 : this.clock.elapsedTime)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.disposeFns.forEach((f) => f())
    this.renderer.dispose()
  }
}

const isLand = (k: Kind) => k !== 'sea' && k !== 'coast'

/** Triangles with one flat colour each, gathered into a geometry. */
class Builder {
  private pos: number[] = []
  private col: number[] = []
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

/** A map's pixels, for reading on the CPU. */
type MapData = { data: Uint8ClampedArray; w: number; h: number }

function readMap(url: string, width: number): Promise<MapData> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const w = width
      const h = width / 2
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(img, 0, 0, w, h)
      resolve({ data: ctx.getImageData(0, 0, w, h).data, w, h })
    }
    img.onerror = reject
    img.src = url
  })
}

/** The map's colour (0–1 per channel) under a direction from the globe's centre. */
function sampleRGB(map: MapData, d: THREE.Vector3): [number, number, number] {
  // Inverse of latLngToVec (geo.ts): x = -sinθ·cosφ, y = cosθ, z = sinθ·sinφ.
  let u = Math.atan2(d.z, -d.x) / (Math.PI * 2)
  if (u < 0) u += 1
  const v = Math.acos(Math.max(-1, Math.min(1, d.y))) / Math.PI
  const x = Math.min(map.w - 1, Math.floor(u * map.w))
  const y = Math.min(map.h - 1, Math.floor(v * map.h))
  const i = (y * map.w + x) * 4
  return [map.data[i] / 255, map.data[i + 1] / 255, map.data[i + 2] / 255]
}

const sample = (map: MapData, d: THREE.Vector3) => sampleRGB(map, d)[0]

/** Sea or which kind of land, from the maps under a face (its centre and toward each corner). */
function classify(centre: THREE.Vector3, corners: THREE.Vector3[], day: MapData, ocean: MapData): Kind {
  const probe = new THREE.Vector3()
  const points = [centre, ...corners.map((c) => probe.clone().copy(centre).lerp(c, 0.5).normalize())]
  let water = 0
  const rgb = [0, 0, 0]
  for (const p of points) {
    water += sample(ocean, p)
    const c = sampleRGB(day, p)
    rgb[0] += c[0]
    rgb[1] += c[1]
    rgb[2] += c[2]
  }
  if (water / points.length > 0.5) return 'sea'
  const r = (rgb[0] / points.length) * 255
  const g = (rgb[1] / points.length) * 255
  const b = (rgb[2] / points.length) * 255

  let best: Kind = 'grass'
  let bestD = Infinity
  for (const [kind, [sr, sg, sb]] of MAP_SAMPLES) {
    // Weighted RGB distance, close enough to how we see.
    const d = 2 * (r - sr) ** 2 + 4 * (g - sg) ** 2 + 3 * (b - sb) ** 2
    if (d < bestD) {
      bestD = d
      best = kind
    }
  }
  // The day map is December: snow lies across the north. Keep ice for the polar regions and
  // Greenland; snow further south counts as rock (the land under it, give or take).
  const lat = (Math.asin(centre.y) * 180) / Math.PI
  if (best === 'ice' && lat < 62 && lat > -60) best = 'rock'
  return best
}

/** A steady integer for a string. */
function hashString(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** A steady pseudo-random number 0–1 for an integer. */
function hash(n: number) {
  const s = Math.sin((n % 100003) * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}
