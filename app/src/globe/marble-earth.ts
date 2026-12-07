import * as THREE from 'three'
import { type LatLng } from './geo'
import { GlobeRig, frameCamera } from './globe-rig'
import { Stars } from './stars'

/**
 * The earth as a studio model: the real photo, but vivid and matte, like a painted globe lit in a
 * dark room. Closer to a "blue marble" picture than to the view from orbit (`earth-scene.ts`):
 * no night side with city lights, no bright halo, and the whole visible face in soft light.
 *
 * Layers, inside out:
 * - Surface: NASA land with more colour; the sea repainted a rich blue that lightens in shallow
 *   water near the coasts; soft shadows under the clouds.
 * - Clouds: thick and white on their own shell, with relief (the cloud map doubles as a height
 *   map, so each bank has a lit side and a shaded side).
 * - Atmosphere: a faint blue haze at the edge and a thin glow just outside it.
 * - Stars far behind (stars.ts).
 */

export type MarbleEarthOptions = {
  start: LatLng
  lift?: number
  reducedMotion?: boolean
  onReady?: () => void
}

export const MARBLE_BG = '#05060c'

const TEX = '/textures/earth'

// The key light, in view space: up and to the left, well in front, so the face we see is lit.
const SUN = new THREE.Vector3(-0.55, 0.5, 0.67).normalize()

const SEA = { deep: '#08227c', mid: '#1646ab', shallow: '#4390d6' }

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal; // view space
  varying vec3 vEast;   // view space, along the surface toward the east
  varying vec3 vNorth;  // view space, along the surface toward the north
  varying vec3 vView;   // view space, surface → camera
  void main() {
    vUv = uv;
    vec3 p = normalize(position);
    vec3 east = cross(vec3(0.0, 1.0, 0.0), p);
    east = length(east) > 1e-4 ? normalize(east) : vec3(1.0, 0.0, 0.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vEast = normalize(normalMatrix * east);
    vNorth = normalize(normalMatrix * cross(p, east));
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const surfaceFragment = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uOcean;
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uShallow;
  uniform float uCloudShift; // the clouds' drift, so their shadows follow them
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    float ndl = dot(n, uSun);
    float ndv = max(dot(n, v), 0.0);

    // Land: the photo with more colour and a little more light.
    vec3 land = texture2D(uDay, vUv).rgb;
    float grey = dot(land, vec3(0.3, 0.59, 0.11));
    land = max(mix(vec3(grey), land, 1.35), 0.0) * 1.25;

    // Sea: deep blue, lighter near land (a blurred copy of the land/water map says how near) and
    // a touch lighter toward the tropics.
    float open = texture2D(uOcean, vUv, 4.0).r;
    float shallow = 1.0 - smoothstep(0.55, 0.98, open);
    float tropic = 1.0 - smoothstep(0.0, 0.45, abs(vUv.y - 0.5));
    vec3 sea = mix(uDeep, uMid, 0.25 + 0.5 * tropic);
    sea = mix(sea, uShallow, shallow * 0.7);

    float water = smoothstep(0.35, 0.65, texture2D(uOcean, vUv).r);
    vec3 col = mix(land, sea, water);

    // Shadows under the clouds, pushed a little away from the light.
    float shade = texture2D(uClouds, vUv + vec2(uCloudShift + 0.0035, -0.0025)).r;
    col *= 1.0 - smoothstep(0.2, 0.8, shade) * 0.45;

    // Soft studio light: wraps well past the edge of day, and the dark side never goes black.
    float lit = 0.1 + 0.95 * smoothstep(-0.45, 0.85, ndl);
    col *= lit;

    // A broad soft sheen on the water.
    float sheen = pow(max(dot(n, normalize(uSun + v)), 0.0), 22.0);
    col += vec3(0.75, 0.87, 1.0) * sheen * water * 0.16;

    // Haze at the edge.
    float rim = pow(1.0 - ndv, 3.2);
    col = mix(col, vec3(0.32, 0.58, 1.0) * lit, rim * 0.45);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const cloudFragment = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vEast;
  varying vec3 vNorth;
  varying vec3 vView;

  float height(vec2 uv) { return texture2D(uClouds, uv, 0.5).r; }

  void main() {
    float h = height(vUv);
    float a = smoothstep(0.16, 0.7, h);
    if (a < 0.01) discard;

    // Relief: the slope of the cloud map tilts the surface, so banks get a lit and a shaded side.
    vec2 d = vec2(1.0 / 1024.0, 1.0 / 512.0);
    float slopeE = height(vUv + vec2(d.x, 0.0)) - height(vUv - vec2(d.x, 0.0));
    float slopeN = height(vUv + vec2(0.0, d.y)) - height(vUv - vec2(0.0, d.y));
    vec3 n = normalize(normalize(vNormal) - (slopeE * normalize(vEast) + slopeN * normalize(vNorth)) * 2.6);

    float ndl = dot(n, uSun);
    float lit = 0.22 + 0.9 * smoothstep(-0.4, 0.8, ndl);
    // Thin edges and shaded sides lean blue-grey; thick sunlit tops are white.
    vec3 col = mix(vec3(0.62, 0.7, 0.86), vec3(1.0), smoothstep(0.3, 0.85, h) * 0.6 + 0.4) * lit;

    float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.0);
    gl_FragColor = vec4(col, a * (0.96 - rim * 0.4));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const glowFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform float uEdge; // dot(n, v) where the shell meets the planet's edge
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // The inside of a shell a little bigger than the planet: brightest against the planet's edge,
    // gone at the shell's own edge.
    vec3 n = normalize(vNormal);
    float glow = pow(clamp(dot(n, normalize(vView)) / uEdge, 0.0, 1.0), 3.0);
    float day = smoothstep(-0.6, 0.6, dot(n, uSun));
    gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * glow * (0.08 + 0.5 * day), 1.0);
  }
`

export class MarbleEarth {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  private rig: GlobeRig
  private clouds: THREE.Mesh
  private surfaceMat: THREE.ShaderMaterial
  private stars = new Stars(1800)
  private reduce: boolean
  private raf = 0
  private clock = new THREE.Clock()
  private cloudShift = 0
  private disposeFns: (() => void)[] = []

  constructor(canvas: HTMLCanvasElement, opts: MarbleEarthOptions) {
    this.reduce = !!opts.reducedMotion
    this.rig = new GlobeRig(opts.start, opts.lift ?? 30, this.reduce)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(new THREE.Color(MARBLE_BG), 1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    // Filmic tone mapping keeps the sunlit clouds from blowing out to flat white.
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2

    const manager = new THREE.LoadingManager(() => opts.onReady?.())
    const loader = new THREE.TextureLoader(manager)
    const aniso = this.renderer.capabilities.getMaxAnisotropy()
    const tex = (name: string, color = false) => {
      const t = loader.load(`${TEX}/${name}`)
      t.anisotropy = aniso
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.wrapS = THREE.RepeatWrapping
      this.disposeFns.push(() => t.dispose())
      return t
    }
    const cloudTex = tex('clouds.webp')

    const sphere = new THREE.SphereGeometry(1, 160, 80)
    this.surfaceMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: surfaceFragment,
      uniforms: {
        uDay: { value: tex('day.webp', true) },
        uOcean: { value: tex('ocean.webp') },
        uClouds: { value: cloudTex },
        uSun: { value: SUN },
        uDeep: { value: new THREE.Color(SEA.deep) },
        uMid: { value: new THREE.Color(SEA.mid) },
        uShallow: { value: new THREE.Color(SEA.shallow) },
        uCloudShift: { value: 0 },
      },
    })
    const surface = new THREE.Mesh(sphere, this.surfaceMat)

    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: cloudFragment,
      uniforms: { uClouds: { value: cloudTex }, uSun: { value: SUN } },
      transparent: true,
      depthWrite: false,
    })
    this.clouds = new THREE.Mesh(sphere, cloudMat)
    this.clouds.scale.setScalar(1.008)

    const GLOW = 1.045
    const glowMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: glowFragment,
      uniforms: { uSun: { value: SUN }, uEdge: { value: -Math.sqrt(1 - 1 / (GLOW * GLOW)) } },
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const glow = new THREE.Mesh(new THREE.SphereGeometry(GLOW, 96, 48), glowMat)

    this.rig.spin.add(surface, this.clouds)
    this.scene.add(glow, this.rig.tilt, this.stars.points)

    this.disposeFns.push(() => {
      sphere.dispose()
      glow.geometry.dispose()
      this.surfaceMat.dispose()
      cloudMat.dispose()
      glowMat.dispose()
      this.stars.dispose()
    })

    this.disposeFns.push(this.rig.bind(canvas))
    this.resize()
    const onResize = () => this.resize()
    window.addEventListener('resize', onResize)
    this.disposeFns.push(() => window.removeEventListener('resize', onResize))
    this.loop()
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
    // Clouds drift east, very slowly (a full turn in about 40 minutes).
    if (!this.reduce) this.cloudShift = (this.cloudShift + dt / 2400) % 1
    this.clouds.rotation.y = this.cloudShift * Math.PI * 2
    this.surfaceMat.uniforms.uCloudShift.value = -this.cloudShift
    this.stars.setTime(this.reduce ? 0 : this.clock.elapsedTime)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.disposeFns.forEach((f) => f())
    this.renderer.dispose()
  }
}
