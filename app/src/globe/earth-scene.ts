import * as THREE from 'three'
import { type LatLng } from './geo'
import { GlobeRig, frameCamera } from './globe-rig'
import { Stars } from './stars'

/**
 * The earth in space, plain three.js (one canvas, fixed behind the page).
 *
 * Layers, inside out:
 * - Surface: NASA Blue Marble by day, Black Marble city lights by night, blended across a soft
 *   terminator. Oceans get a sun glint (a land/water mask keeps it off the continents), and a thin
 *   blue haze builds toward the edge of the disc.
 * - Clouds: a second sphere just above the surface, lit by the same sun, drifting slowly.
 * - Atmosphere: a larger back-facing shell that glows outward from the rim, brighter on the day side.
 * - Stars: a fixed field of points far behind (stars.ts).
 *
 * Framing: the camera looks straight at the globe, then the view is shifted so the globe's centre
 * sits near the bottom edge of the window. Only the top half shows, with a level horizon.
 *
 * The globe turns with `yaw` (around its axis) and `pitch` (tipping toward the viewer). Dragging
 * turns it, with a little inertia when let go.
 */

export type EarthOptions = {
  /** The place facing the viewer on arrival. */
  start: LatLng
  /** Degrees the start place sits above the centre of the disc. */
  lift?: number
  reducedMotion?: boolean
  /** Called once every texture has loaded (the page fades the globe in then). */
  onReady?: () => void
}

const TEX = '/textures/earth'

// The sun, in view space: up and to the left, a little in front. Fixed while the globe turns, so
// the light always falls the same way and the night side (with its city lights) is on the right.
const SUN = new THREE.Vector3(-1.0, 0.3, 0.22).normalize()

const surfaceVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;   // view space
  varying vec3 vView;     // view space, surface → camera
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const surfaceFragment = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uOcean;
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform float uCloudShift; // the clouds' drift, so their shadows follow them
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    float ndl = dot(n, uSun);

    // Day: the map, a touch deeper, lit with a soft terminator.
    vec3 day = texture2D(uDay, vUv).rgb;
    day = pow(day, vec3(1.08)) * 1.05;
    float lit = smoothstep(-0.12, 0.35, ndl);

    // Cloud shadows: darken the ground a little under the clouds.
    float shade = texture2D(uClouds, vUv + vec2(uCloudShift - 0.0015, 0.001)).r;
    day *= 1.0 - shade * 0.35;

    // Night: city lights, warm, only where the sun has gone.
    float lights = texture2D(uNight, vUv).r;
    vec3 night = vec3(1.0, 0.72, 0.42) * pow(lights, 1.6) * 1.5;
    float dark = 1.0 - smoothstep(-0.25, 0.08, ndl);

    // Ocean glint: a broad soft highlight plus a tight bright one.
    float ocean = texture2D(uOcean, vUv).r;
    vec3 h = normalize(uSun + v);
    float spec = pow(max(dot(n, h), 0.0), 60.0) * 0.35 + pow(max(dot(n, h), 0.0), 8.0) * 0.06;
    vec3 glint = vec3(1.0, 0.93, 0.82) * spec * ocean * lit;

    vec3 col = day * (0.03 + lit * 1.0) + glint + night * dark;

    // Haze toward the rim, blue on the day side.
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
    vec3 haze = vec3(0.30, 0.55, 1.0) * rim * (0.02 + 0.98 * smoothstep(-0.2, 0.6, ndl));
    col = mix(col, haze * 1.4, clamp(rim * 0.85, 0.0, 1.0) * 0.4) + haze * 0.2;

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
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal);
    float ndl = dot(n, uSun);
    float a = texture2D(uClouds, vUv).r;
    a = smoothstep(0.08, 0.9, a);
    float lit = smoothstep(-0.15, 0.4, ndl);
    // Clouds catch a little warm light along the terminator.
    vec3 col = mix(vec3(1.0, 0.78, 0.6), vec3(1.0), smoothstep(0.0, 0.35, ndl)) * lit;
    float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 3.0);
    gl_FragColor = vec4(col * 0.94, a * (0.82 - rim * 0.45) * (0.1 + 0.9 * lit));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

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
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // A back-facing shell, 7% bigger than the planet. Looking past the planet's edge we see the
    // far inside of the shell, where dot(n, v) is about -0.36; at the shell's own outer edge it is
    // 0. So the glow is brightest hugging the planet and fades to nothing outward.
    vec3 n = normalize(vNormal);
    float d = dot(n, normalize(vView));
    float glow = pow(clamp(d / -0.36, 0.0, 1.0), 2.4);
    float day = smoothstep(-0.35, 0.5, dot(n, uSun));
    vec3 col = mix(vec3(0.10, 0.22, 0.75), vec3(0.42, 0.68, 1.0), day);
    gl_FragColor = vec4(col * glow * (0.03 + 0.9 * day), 1.0);
  }
`

export class EarthScene {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  private rig: GlobeRig
  private clouds: THREE.Mesh
  private surfaceMat: THREE.ShaderMaterial
  private stars = new Stars()
  private reduce: boolean

  private raf = 0
  private clock = new THREE.Clock()
  private cloudShift = 0
  private disposeFns: (() => void)[] = []

  constructor(canvas: HTMLCanvasElement, opts: EarthOptions) {
    this.reduce = !!opts.reducedMotion
    this.rig = new GlobeRig(opts.start, opts.lift ?? 28, this.reduce)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    // Filmic tone mapping keeps sunlit clouds from blowing out to flat white.
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.25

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
    const day = tex('day.webp', true)
    const night = tex('night.webp')
    const ocean = tex('ocean.webp')
    const cloudTex = tex('clouds.webp')

    const sphere = new THREE.SphereGeometry(1, 160, 80)
    this.surfaceMat = new THREE.ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      uniforms: {
        uDay: { value: day },
        uNight: { value: night },
        uOcean: { value: ocean },
        uClouds: { value: cloudTex },
        uSun: { value: SUN },
        uCloudShift: { value: 0 },
      },
    })
    const surface = new THREE.Mesh(sphere, this.surfaceMat)

    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: cloudFragment,
      uniforms: { uClouds: { value: cloudTex }, uSun: { value: SUN } },
      transparent: true,
      depthWrite: false,
    })
    this.clouds = new THREE.Mesh(sphere, cloudMat)
    this.clouds.scale.setScalar(1.006)

    const glowMat = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      uniforms: { uSun: { value: SUN } },
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.07, 96, 48), glowMat)

    this.rig.spin.add(surface, this.clouds)
    this.scene.add(glow, this.rig.tilt) // the glow stays put: it's round, and its light follows the sun

    this.scene.add(this.stars.points)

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

  /** Size the globe and place its centre near the bottom of the window. */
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
    const t = this.clock.elapsedTime

    this.rig.update(dt)

    // Clouds drift east, very slowly (a full turn in about 40 minutes).
    if (!this.reduce) this.cloudShift = (this.cloudShift + dt / 2400) % 1
    this.clouds.rotation.y = this.cloudShift * Math.PI * 2
    this.surfaceMat.uniforms.uCloudShift.value = -this.cloudShift
    this.stars.setTime(this.reduce ? 0 : t)

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.disposeFns.forEach((f) => f())
    this.renderer.dispose()
  }
}

