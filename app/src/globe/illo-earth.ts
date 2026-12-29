import * as THREE from 'three'
import { facing, latLngToVec, subsolarPoint, type LatLng } from './geo'
import { Trail } from './journey'
import { Planet } from './planet'

const TAU = Math.PI * 2
import { GlobeRig, frameAt, frameCamera, frameSolo, screenRadius } from './globe-rig'

/**
 * The earth as a coloured illustration: a real 3D globe whose every pixel is one of a small set of
 * flat colours. The NASA photo is only used to decide *what* each spot is (forest, grassland, dry
 * land, sand, tundra, ice, sea); the colour drawn comes from a hand-picked palette.
 *
 * One shader, several looks (`PRESETS`):
 * - `px`: the size of one art pixel in CSS pixels. 3 = chunky game pixels, 2 = fine print grain,
 *   0 = no pixelation (drawn at the screen's full resolution).
 * - `dither`: shade with a fixed 4×4 dot pattern (ordered dithering) or with clean flat bands.
 * - `halftone`: shade with round dots on a tilted grid instead, like a printed poster.
 *
 * Layers: sky (space with stars, or paper with drifting haze), the globe (sea in four blues that
 * get lighter near the coast, land by kind, a dark coastline, clouds and their shadows, a rim of
 * light), and a halo around it.
 */

export type IlloPreset = {
  label: string
  /** Art pixel size in CSS pixels; 0 draws at full resolution. */
  px: number
  dither: boolean
  /** With `dither`: use round print dots, one per cell of this many CSS pixels, not the pixel pattern. */
  halftone?: number
  /** Paper grain: how much each pixel's brightness wobbles, 0…1 (0 or absent = none). */
  grain?: number
  /** Dark sky (space) or light sky (paper). The page text follows. */
  dark: boolean
  sky: { base: string; haze: string; hazeAmount: number; star: string; hazeScale?: number; hazeFrom?: number; hazeCentre?: number }
  /** Sea, deep → shallow. */
  ocean: [string, string, string, string]
  land: { forest: string; grass: string; dry: string; sand: string; tundra: string; ice: string }
  /** Land in shadow leans to this colour, land in full sun to `lit`. */
  shade: string
  lit: string
  /** Coastline and the planet's outline. */
  ink: string
  /** Coastline width in art pixels (0 = none) and outline width as a share of the radius. */
  coast: number
  outline: number
  cloud: string
  cloudShade: string
  /** How much of the cloud map shows, 0…1 (0 = no clouds). */
  cloudCover: number
  /** Strength of the sun's reflection on the sea (0 = none). */
  glint: number
  rim: string
  rimAmount: number
  halo: [string, string] | null
  /** How much the photo is blurred before deciding land kinds: higher = bigger, simpler shapes. */
  blur: number
  /**
   * Hand-drawn details that make the flat look livelier: wave marks and an extra depth band in the
   * sea, a few cartoon clouds floating above the surface, peaks on the big mountain ranges and
   * dots for forest. Colours: the two faces of a peak, its snow cap, and a tree.
   */
  extras?: { peak: [string, string]; cap: string; tree: string }
  /** Until first touched, the globe turns on its own at this speed (radians per second). */
  spin?: number
  /** Stand the globe upright (north up, the start place facing us) instead of tipping it forward. */
  upright?: boolean
  /** Degrees the start place sits above the centre of the disc (default 30; `upright` puts it on the centre). */
  lift?: number
  /** Globe size and place: radius as a share of the screen height, and how far its centre sits below the bottom edge (same unit). Absent = the default framing. */
  frame?: { radius: number; drop: number }
  /** Share of the stars kept, 0…1 (default 1): thins the field evenly. */
  stars?: number
  /** City lights at night (NASA "Black Marble"): the light's colour, the glow around big cities, and strength. */
  lights?: { color: string; glow: string; amount: number }
  /** Light the globe from where the sun really is right now: the far side is night, with `lights`. */
  realSun?: boolean
}

/** The most pixels the halftone looks draw a frame (about a 1440×900 window at double size). */
const HALFTONE_BUDGET = 5_000_000
/** The shortest time between two drawn frames, ms (a cap of 80 a second, with some slack for jitter). */
const MIN_FRAME = 1000 / 80 - 0.6

export const PRESETS: Record<string, IlloPreset> = {
  // Chunky game pixels in space.
  a: {
    label: 'Pixel',
    px: 3,
    dither: true,
    dark: true,
    sky: { base: '#090b18', haze: '#141a3a', hazeAmount: 0.55, star: '#dfe7ff' },
    ocean: ['#17214e', '#24408a', '#3a6cbd', '#74b3d8'],
    land: { forest: '#4a7d57', grass: '#89a862', dry: '#b89f68', sand: '#dfc98f', tundra: '#94aa90', ice: '#eef3f4' },
    shade: '#121838',
    lit: '#fff3c9',
    ink: '#0d1230',
    coast: 1,
    outline: 0.012,
    cloud: '#ffffff',
    cloudShade: '#8f9cc4',
    cloudCover: 0.5,
    glint: 0.3,
    rim: '#a9d4ff',
    rimAmount: 0.9,
    halo: ['#1a2874', '#4b7be0'],
    blur: 2.5,
  },
  // Fine print grain on warm paper: closest to the reference's texture, in colour.
  b: {
    label: 'Print',
    px: 2,
    dither: true,
    dark: false,
    sky: { base: '#f2e9d7', haze: '#e3d3b6', hazeAmount: 0.8, star: '#f2e9d7' },
    ocean: ['#3a4f8e', '#5876b9', '#86a3d6', '#bdd1e8'],
    land: { forest: '#5f9069', grass: '#a1b97a', dry: '#ceb47c', sand: '#edd9a7', tundra: '#b5c3a8', ice: '#fcf9f0' },
    shade: '#3a4f8e',
    lit: '#fff8e2',
    ink: '#2b396d',
    coast: 1,
    outline: 0.008,
    cloud: '#fffdf6',
    cloudShade: '#aab8da',
    cloudCover: 0.45,
    glint: 0.3,
    rim: '#dfeaf7',
    rimAmount: 0.6,
    halo: null,
    blur: 2,
  },
  // No pixels: flat colour shapes with clean bands of shade, like a vector illustration.
  c: {
    label: 'Flat',
    px: 0,
    dither: false,
    dark: true,
    sky: { base: '#0c0f20', haze: '#151b3c', hazeAmount: 0, star: '#dfe7ff' },
    ocean: ['#1c2a5c', '#2a478c', '#3d68b3', '#6aa5d0'],
    land: { forest: '#4f8560', grass: '#90ae6b', dry: '#c2a66d', sand: '#e6d098', tundra: '#9eb39b', ice: '#f2f5f3' },
    shade: '#141b40',
    lit: '#fff3c9',
    ink: '#101638',
    coast: 0,
    outline: 0,
    cloud: '#ffffff',
    cloudShade: '#9aa7cc',
    cloudCover: 0.5,
    glint: 0,
    rim: '#bcdcff',
    rimAmount: 1.1,
    halo: ['#1a2874', '#3e68c8'],
    blur: 3.5,
    // Tried and dropped (Bruno didn't like them); uncomment to bring back wave marks, cartoon
    // clouds, mountain peaks, forest dots and the idle spin:
    // extras: { peak: ['#b3a58f', '#77718a'], cap: '#f4f6f4', tree: '#3d7052' },
    // spin: 0.02,
  },
  // Print, without the pixels: round halftone dots on plain grainy paper. Made because B sat too
  // close to the reference (square pixel dither + dithered haze in the sky).
  e: {
    label: 'Halftone',
    px: 0,
    dither: true,
    halftone: 5,
    grain: 0.035,
    dark: false,
    sky: { base: '#f3ecdf', haze: '#f3ecdf', hazeAmount: 0, star: '#f3ecdf' },
    ocean: ['#2f4788', '#4f70b8', '#86a6d8', '#c3d6ea'],
    land: { forest: '#548a62', grass: '#9cb874', dry: '#cfb277', sand: '#efdba6', tundra: '#b3c3a6', ice: '#fdfaf1' },
    shade: '#2f4788',
    lit: '#fff8e2',
    ink: '#26335f',
    coast: 2,
    outline: 0.006,
    cloud: '#fffdf6',
    cloudShade: '#aab8da',
    cloudCover: 0.42,
    glint: 0.3,
    rim: '#e3ecf7',
    rimAmount: 0.5,
    halo: null,
    blur: 2.5,
  },
  // Bruno's pick (Figma "Globe hero / C · Flat", 229:4488): the Halftone earth, upright, big, on
  // the Flat look's dark starry sky, with fewer stars.
  f: {
    label: 'Night halftone',
    px: 0,
    dither: true,
    halftone: 5,
    grain: 0.035,
    dark: true,
    // Big, faint nebulas drifting behind the stars, in the globe's halftone dots: strongest at the
    // sides, faint down the middle where the text sits.
    sky: { base: '#0c0f20', haze: '#22306a', hazeAmount: 0.9, star: '#dfe7ff', hazeScale: 1.1, hazeFrom: 0.3, hazeCentre: 0.2 },
    ocean: ['#2f4788', '#4f70b8', '#86a6d8', '#c3d6ea'],
    land: { forest: '#548a62', grass: '#9cb874', dry: '#cfb277', sand: '#efdba6', tundra: '#b3c3a6', ice: '#fdfaf1' },
    shade: '#2f4788',
    lit: '#fff8e2',
    ink: '#26335f',
    coast: 2,
    outline: 0.006,
    cloud: '#fffdf6',
    cloudShade: '#aab8da',
    cloudCover: 0.42,
    glint: 0, // Bruno: no sun spot on the sea
    rim: '#e3ecf7',
    rimAmount: 0.5,
    halo: null,
    blur: 2.5,
    // Tipped just enough that Salvador (home), and the pin on it, shows in the visible top of the globe
    // (upright, as in the Figma frame, it sits below the screen's bottom edge).
    lift: 22,
    // Measured from the Figma frame: radius 528 and centre 26px below the bottom, on a 900-high screen.
    frame: { radius: 0.587, drop: 0.029 },
    stars: 0.65,
    // Day and night as they are right now: drag round to the night side to see the city lights.
    realSun: true,
    lights: { color: '#ffd581', glow: '#8a5f32', amount: 1 },
  },
}

// The same earth at night: moonlit navy sea and dark land, city lights as warm halftone dots
// (bright cities solid, smaller towns smaller dots), thin dim clouds that hide some of them.
PRESETS.night = {
  ...PRESETS.f,
  realSun: false,
  label: 'Night halftone, night',
  ocean: ['#070b1c', '#0c1430', '#142049', '#1e2d63'],
  land: { forest: '#1a2629', grass: '#212d2c', dry: '#2b2e2c', sand: '#333430', tundra: '#2c3440', ice: '#56627e' },
  shade: '#04060f',
  lit: '#7d93c9',
  ink: '#2a3866',
  cloud: '#323d63',
  cloudShade: '#1f2747',
  cloudCover: 0.32,
  rim: '#3550a0',
  rimAmount: 0.6,
  lights: { color: '#ffd581', glow: '#8a5f32', amount: 1 },
}

export type IlloEarthOptions = {
  /** The whole globe alone, centred, on a clear background (no sky): for exporting it as a picture. */
  solo?: boolean
  /** The sky alone, every star lit (none blinking off): for exporting the star field. */
  skyOnly?: boolean
  preset: IlloPreset
  start: LatLng
  lift?: number
  reducedMotion?: boolean
  onReady?: () => void
  /** After each resize: where the top of the globe is on screen, in CSS pixels from the top. */
  onLayout?: (globeTop: number) => void
  /** Places with a pin (drawn in HTML by the page). */
  pins?: LatLng[]
  /**
   * Every frame, for each of `pins`: where it is on screen (CSS pixels) and how much it faces us
   * (1 = straight at us, 0 = on the edge, below 0 = round the back).
   */
  onPin?: (index: number, x: number, y: number, facing: number) => void
  /**
   * While the globe leaves (`leave`): just under its bottom edge (px from the top of the screen), so
   * the next section can ride up right behind it; `t` is how far it has gone (0 in view, 1 gone).
   */
  onAway?: (under: number, t: number) => void
  /** For presets with the real sun: the moment to light (default: now, kept current). */
  time?: Date
  /** Turn the globe by dragging (default true). Off when the page moves it (`travel`). */
  drag?: boolean
}

/** How the globe sits on screen: `hero` the big top half under the intro, `focus` the whole globe centred. */
export type GlobeView = 'hero' | 'focus'

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const TEX = '/textures/earth'

// The sun, in view space: up and to the left, in front. Most of the visible half is in daylight.
const SUN = new THREE.Vector3(-0.6, 0.55, 0.6).normalize()

// Colours as they appear in the NASA photo, one or two per kind of land. Each spot takes the
// palette colour of whichever of these it is closest to.
const KINDS: { photo: [number, number, number]; kind: keyof IlloPreset['land'] }[] = [
  { photo: [0.1, 0.2, 0.07], kind: 'forest' },
  { photo: [0.29, 0.33, 0.15], kind: 'grass' },
  { photo: [0.45, 0.38, 0.22], kind: 'dry' },
  { photo: [0.66, 0.4, 0.24], kind: 'dry' }, // red desert
  { photo: [0.76, 0.61, 0.43], kind: 'sand' },
  { photo: [0.6, 0.62, 0.62], kind: 'tundra' }, // thin snow
  { photo: [0.88, 0.9, 0.92], kind: 'tundra' }, // snow: ice near the poles, tundra elsewhere (see shader)
]
const SNOW = KINDS.length - 1

/**
 * The big mountain ranges, as lines of [lng, lat] with a width in degrees. Drawn once into a small
 * map (white = mountains) that tells the shader where to put peaks.
 */
const RANGES: { width: number; line: [number, number][] }[] = [
  { width: 3.5, line: [[-72, 10], [-77, 0], [-78, -8], [-72, -16], [-68, -22], [-70, -33], [-72, -42], [-73, -50]] }, // Andes
  { width: 5, line: [[-150, 62], [-135, 60], [-125, 54], [-118, 50], [-112, 44], [-107, 39], [-105, 34]] }, // Rockies
  { width: 3, line: [[-107, 28], [-103, 22], [-99, 19]] }, // Sierra Madre
  { width: 2.5, line: [[-84, 35], [-78, 39], [-72, 44]] }, // Appalachians
  { width: 3, line: [[6, 45], [10, 46.5], [14, 47]] }, // Alps
  { width: 3, line: [[7, 60], [14, 65], [20, 69]] }, // Scandinavia
  { width: 2.5, line: [[40, 43.5], [47, 42]] }, // Caucasus
  { width: 2.5, line: [[59, 52], [60, 60], [65, 67]] }, // Urals
  { width: 3, line: [[-8, 31], [-2, 34], [6, 35.5]] }, // Atlas
  { width: 4, line: [[38, 8], [39, 13]] }, // Ethiopian highlands
  { width: 3, line: [[30, -2], [35, -4], [36, -9]] }, // East African rift
  { width: 3, line: [[28, -30], [30, -27]] }, // Drakensberg
  { width: 3, line: [[46, 35], [52, 30], [56, 28]] }, // Zagros
  { width: 4, line: [[68, 36], [74, 35], [80, 31], [86, 28.5], [92, 28], [97, 28]] }, // Hindu Kush, Himalaya
  { width: 5, line: [[80, 34], [90, 33], [98, 32]] }, // Tibet
  { width: 3, line: [[72, 41], [80, 42], [88, 46], [95, 49]] }, // Tian Shan, Altai
  { width: 3, line: [[110, 56], [125, 62], [140, 65]] }, // East Siberia
  { width: 2.5, line: [[146, -37], [150, -32], [152, -27], [146, -19]] }, // Great Dividing Range
  { width: 2.5, line: [[168, -45], [171, -43]] }, // Southern Alps
  { width: 2.5, line: [[137, -4], [144, -6]] }, // New Guinea
]

function rangesTexture() {
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = '#fff'
  g.lineCap = g.lineJoin = 'round'
  for (const r of RANGES) {
    g.lineWidth = ((r.width * 1.3) / 180) * H
    g.beginPath()
    r.line.forEach(([lng, lat], i) => g[i ? 'lineTo' : 'moveTo'](((lng + 180) / 360) * W, ((90 - lat) / 180) * H))
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  t.generateMipmaps = false
  t.minFilter = THREE.LinearFilter
  return t
}

/** How many cartoon clouds float around the globe (a third or so are in view at a time). */
const PUFFS = 22

/** Where the clouds sit: xyz is the place on the globe, w the size in radians (negative = mirrored). */
function puffs() {
  let s = 4220
  const rand = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: PUFFS }, (_, k) => {
    const v = latLngToVec({ lat: rand() * 100 - 48, lng: -180 + ((k + rand() * 0.7) * 360) / PUFFS })
    return new THREE.Vector4(v.x, v.y, v.z, (0.11 + rand() * 0.08) * (rand() < 0.5 ? -1 : 1))
  })
}

const raw = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/**
 * `thr()`: the threshold that decides between two neighbouring colours. With dithering on it is a
 * 4×4 pattern over the screen, so a 30% tone becomes 30% of the dots; off, it is a flat 0.5 and
 * tones snap to the nearest colour (clean bands).
 */
const DITHER = /* glsl */ `
  uniform float uDither; // 0 = flat bands, 1 = pixel pattern, 2 = halftone dots
  uniform float uCell;   // halftone: the size of one dot's cell, in drawn pixels
  uniform float uGrain;
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  // Round dots on a grid tilted 30°: the threshold grows from each cell's centre outward, so a
  // 30% tone becomes dots covering 30% of the area.
  float halftone() {
    vec2 g = fract(mat2(0.866, -0.5, 0.5, 0.866) * gl_FragCoord.xy / uCell) - 0.5;
    return clamp(3.14159 * dot(g, g), 0.02, 0.98);
  }
  float thr() { return uDither > 1.5 ? halftone() : uDither > 0.5 ? bayer4(gl_FragCoord.xy) + 0.03125 : 0.5; }
  // Paper grain: a tiny random lift or drop in brightness per pixel.
  vec3 grain(vec3 col) {
    float r = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
    return col + (r - 0.5) * uGrain;
  }
  // Which of n+1 steps a 0…1 tone lands on.
  float level(float l, float n, float t) {
    float x = clamp(l, 0.0, 1.0) * n;
    float i = floor(x);
    if (x - i > t) i += 1.0;
    return min(i, n);
  }
`

/**
 * The cartoon clouds, shared by the cloud layer (draws them) and the surface (draws their
 * shadows). `puffs(p, off)`: how far a point of the globe is from the nearest cloud's outline, in
 * cloud sizes, negative inside. `off` slides every cloud sideways/up, for shadows and shading.
 */
const PUFF = /* glsl */ `
  #define PUFFS ${PUFFS}
  uniform vec4 uPuff[PUFFS];
  uniform float uPuffTurn; // the clouds' own slow drift around the globe
  // One cloud: three bumps on a flat rounded base.
  float puffShape(vec2 q) {
    float d = length(q - vec2(-0.55, 0.0)) - 0.32;
    d = min(d, length(q - vec2(-0.1, 0.22)) - 0.45);
    d = min(d, length(q - vec2(0.45, 0.05)) - 0.36);
    return min(d, length(max(abs(q - vec2(0.0, -0.12)) - vec2(0.67, 0.0), 0.0)) - 0.2);
  }
  float puffs(vec3 p, vec2 off) {
    float c = cos(uPuffTurn), s = sin(uPuffTurn);
    p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
    float best = 9.0;
    for (int k = 0; k < PUFFS; k++) {
      vec3 centre = uPuff[k].xyz;
      if (dot(p, centre) < 0.9) continue;
      vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), centre));
      vec2 q = vec2(dot(p, east), dot(p, cross(centre, east))) / abs(uPuff[k].w) - off;
      if (uPuff[k].w < 0.0) q.x = -q.x;
      best = min(best, puffShape(q));
    }
    return best;
  }
  // 1 inside the clouds, 0 outside, with a soft one-pixel edge.
  float puffCover(vec3 p, vec2 off) {
    float d = puffs(p, off);
    float aa = min(fwidth(d), 0.08);
    return 1.0 - smoothstep(-aa, aa, d);
  }
`

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos; // the point on the globe, in the globe's own frame
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vPos = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const surfaceFragment = /* glsl */ `
  #define KINDS ${KINDS.length}
  uniform sampler2D uDay;
  uniform sampler2D uOcean;
  uniform sampler2D uClouds;
  uniform sampler2D uNight;
  uniform float uLights;
  uniform float uRealSun; // 1: uSun is the real sun, and its far side is night
  uniform vec3 uLightCol;
  uniform vec3 uLightGlow;
  uniform vec3 uSun;
  uniform vec3 uO[4];
  uniform vec3 uPhoto[KINDS];
  uniform vec3 uLand[KINDS];
  uniform vec3 uIce;
  uniform vec3 uShade;
  uniform vec3 uLit;
  uniform vec3 uInk;
  uniform vec3 uCloud;
  uniform vec3 uCloudShade;
  uniform vec3 uRim;
  uniform float uBlur;
  uniform float uCoast;
  uniform float uOutline;
  uniform float uCloudShift;
  uniform float uCloudCover;
  uniform float uGlint;
  uniform float uRimAmount;
  uniform float uExtras;
  uniform float uTime;
  uniform sampler2D uRanges;
  uniform vec3 uPeakLight;
  uniform vec3 uPeakDark;
  uniform vec3 uPeakCap;
  uniform vec3 uTree;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  ${DITHER}
  ${PUFF}

  float water(vec2 uv) { return texture2D(uOcean, uv).r; }

  // A day colour as it looks by moonlight: much darker, half the colour gone, pushed toward blue.
  vec3 nightTone(vec3 c) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    return mix(vec3(l), c, 0.5) * vec3(0.2, 0.25, 0.42);
  }

  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Cut the globe into cells about \`deg\` degrees wide at every latitude (fewer per row toward the
  // poles), every other row shifted half a cell. Returns the position inside the cell (-0.5…0.5),
  // the cell's id and the map position of its centre. One small drawing goes in each cell.
  vec2 grid(vec2 uv, float deg, out vec2 id, out vec2 centre) {
    float rows = floor(180.0 / deg);
    float r = floor(uv.y * rows);
    float cols = max(1.0, floor(360.0 / deg * cos(((r + 0.5) / rows - 0.5) * 3.14159265)));
    float shift = mod(r, 2.0) * 0.5;
    float x = uv.x * cols + shift;
    id = vec2(floor(x), r);
    centre = vec2((id.x + 0.5 - shift) / cols, (r + 0.5) / rows);
    return vec2(fract(x), fract(uv.y * rows)) - 0.5;
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    float ndl = dot(n, uSun);
    float ndv = max(dot(n, v), 0.0);
    float t = thr();

    // With the real sun, the side facing away from it is night. The line between them is a few
    // degrees of dots rather than a hard edge.
    bool real = uRealSun > 0.5;
    bool night = real && ndl + (t - 0.5) * 0.12 < 0.0;

    // Clouds drift slowly; each one drops a shadow a little away from the sun.
    vec2 cuv = vUv + vec2(uCloudShift, 0.0);
    float lo = 1.0 - uCloudCover;
    float cloud = smoothstep(lo, lo + 0.3, texture2D(uClouds, cuv, 2.0).r);
    float shadow = smoothstep(lo, lo + 0.3, texture2D(uClouds, cuv + vec2(-0.007, 0.006), 2.0).r);

    // Night is drawn as an evenly lit (moonlit) earth, darkened afterwards by nightTone().
    float sunlight = real ? smoothstep(-0.05, 0.6, ndl) : smoothstep(-0.25, 0.75, ndl);
    float light = (night ? 0.55 : sunlight) - shadow * 0.3;

    vec3 col;
    if (water(vUv) > 0.5) {
      // Sea: lighter where the sun is high and near the coast (shallow water), a glint on top.
      float open = texture2D(uOcean, vUv, 4.5).r; // blurred mask: below 1 means land is near
      float shallow = 1.0 - smoothstep(0.6, 0.97, open);
      float glint = pow(max(dot(n, normalize(uSun + v)), 0.0), 90.0);
      vec3 foam = mix(uO[3], vec3(1.0), 0.35);
      float i;
      if (uExtras > 0.5) {
        // One more depth band: a wide shelf around the continents, then the shallows, then foam.
        float shelf = 1.0 - smoothstep(0.82, 0.995, texture2D(uOcean, vUv, 6.5).r);
        i = level(light * 0.5 + shelf * 0.25 + shallow * 0.25, 4.0, t);
      } else {
        i = level(light * 0.62 + shallow * 0.42 + glint * uGlint, 3.0, t);
      }
      col = i < 0.5 ? uO[0] : i < 1.5 ? uO[1] : i < 2.5 ? uO[2] : i < 3.5 ? uO[3] : foam;

      if (uExtras > 0.5) {
        // Wave marks in open water: a little "~" in some cells, drifting east, each one
        // stretching out and shrinking back at its own pace.
        float drift = uTime * 0.0005;
        vec2 id, centre;
        vec2 g = grid(vec2(vUv.x + drift, vUv.y), 5.0, id, centre);
        float h = hash21(id);
        float grow = smoothstep(-0.3, 0.6, sin(uTime * 0.5 + h * 40.0));
        if (h > 0.4 && grow > 0.02 && textureLod(uOcean, vec2(centre.x - drift, centre.y), 5.0).r > 0.94) {
          float aa = fwidth(vUv.y) * 36.0;
          vec2 q = g - (vec2(hash21(id + 2.0), hash21(id + 9.0)) - 0.5) * 0.3;
          float d = max(abs(q.y - 0.07 * sin(q.x * 14.0)) - 0.04, abs(q.x) - 0.3 * grow);
          vec3 lighter = i < 0.5 ? uO[1] : i < 1.5 ? uO[2] : i < 2.5 ? uO[3] : foam;
          col = mix(col, lighter, (1.0 - smoothstep(-aa, aa, d)) * smoothstep(0.02, 0.2, grow));
        }
      }
    } else {
      // Land: the two closest kinds; between them the dither picks, so kinds blend in dots.
      vec3 photo = texture2D(uDay, vUv, uBlur).rgb;
      float d1 = 9.0, d2 = 9.0;
      vec3 c1 = uLand[0], c2 = uLand[0];
      float snow1 = 0.0, snow2 = 0.0;
      for (int k = 0; k < KINDS; k++) {
        vec3 e = photo - uPhoto[k];
        float d = dot(e, e);
        float s = k == ${SNOW} ? 1.0 : 0.0;
        if (d < d1) { d2 = d1; c2 = c1; snow2 = snow1; d1 = d; c1 = uLand[k]; snow1 = s; }
        else if (d < d2) { d2 = d; c2 = uLand[k]; snow2 = s; }
      }
      float share = sqrt(d1) / (sqrt(d1) + sqrt(d2) + 1e-5); // 0 = clearly the first, 0.5 = between
      bool second = smoothstep(0.36, 0.5, share) * 0.5 > t;
      vec3 base = second ? c2 : c1;
      // The photo is from December, with snow far south. Keep ice for the polar regions only.
      float lat = abs(vUv.y - 0.5) * 180.0;
      if ((second ? snow2 : snow1) > 0.5 && lat + (t - 0.5) * 8.0 > 60.0) base = uIce;

      if (uExtras > 0.5) {
        vec2 id, centre;
        // Forest: a darker dot per cell where the photo says forest.
        vec2 g = grid(vUv, 1.6, id, centre);
        float h = hash21(id);
        vec3 there = textureLod(uDay, centre, 3.0).rgb;
        vec3 e0 = there - uPhoto[0], e1 = there - uPhoto[1];
        if (h > 0.25 && dot(e0, e0) < dot(e1, e1) && textureLod(uOcean, centre, 1.0).r < 0.4) {
          float aa = fwidth(vUv.y) * 112.0;
          vec2 q = g - (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.3;
          base = mix(base, uTree, 1.0 - smoothstep(-aa, aa, length(q) - (0.17 + 0.1 * h)));
        }
        // Mountains: a two-faced peak per cell along the big ranges, the taller ones snow-capped.
        g = grid(vUv, 3.6, id, centre);
        if (textureLod(uRanges, centre, 0.0).r > 0.4 && textureLod(uOcean, centre, 1.0).r < 0.4) {
          float aa = fwidth(vUv.y) * 50.0;
          float size = 0.75 + 0.4 * hash21(id + 1.3);
          vec2 q = (g - vec2((hash21(id + 5.0) - 0.5) * 0.2, 0.0)) / size;
          float below = 0.36 - q.y; // how far under the summit
          float d = max(abs(q.x) - below * 0.62, -(q.y + 0.3));
          vec3 face = q.x < below * 0.2 ? uPeakLight : uPeakDark;
          if (size > 0.93 && below < 0.2 + 0.035 * sign(sin(q.x * 45.0))) face = uPeakCap;
          base = mix(base, face, 1.0 - smoothstep(-aa, aa, d));
        }
      }

      float i = level(light, 2.0, t);
      col = i < 0.5 ? mix(base, uShade, 0.62) : i < 1.5 ? base : mix(base, uLit, 0.22);

      // Coastline: land that touches water one pixel away.
      if (uCoast > 0.0) {
        vec2 dx = dFdx(vUv) * uCoast, dy = dFdy(vUv) * uCoast;
        float near = max(max(water(vUv + dx), water(vUv - dx)), max(water(vUv + dy), water(vUv - dy)));
        if (near > 0.5) col = uInk;
      }
    }

    // City lights: a soft glow around the big cities, then the lights themselves. The halftone
    // turns brightness into dot size, so a metropolis is a solid patch and a town a speck.
    if (night) col = nightTone(col);
    if (uLights > 0.0 && (!real || night)) {
      float glow = texture2D(uNight, vUv, 3.5).r;
      float city = texture2D(uNight, vUv, 0.5).r;
      if (glow * uLights * 3.0 > t) col = mix(col, uLightGlow, 0.7);
      if (city * uLights * 1.8 > t) col = uLightCol;
    }

    if (cloud > t) {
      col = light > 0.3 ? uCloud : uCloudShade;
      if (night) col = nightTone(col);
    }

    // Shadows of the cartoon clouds, down and to the right of each one.
    if (uExtras > 0.5) col = mix(col, uShade, puffCover(normalize(vPos), vec2(0.1, -0.16)) * 0.28);

    // The atmosphere seen edge-on: a rim of light on the day side.
    float rim = pow(1.0 - ndv, 4.0) * smoothstep(-0.1, 0.5, ndl) * uRimAmount;
    if (rim > t) col = uRim;

    // The planet's outline.
    if (sqrt(1.0 - ndv * ndv) > 1.0 - uOutline) col = uInk;

    gl_FragColor = vec4(grain(col), 1.0);
  }
`

const puffFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uCloud;
  uniform vec3 uCloudShade;
  uniform vec3 uShade;
  varying vec3 vPos;
  varying vec3 vNormal;
  ${PUFF}
  void main() {
    vec3 p = normalize(vPos);
    float a = puffCover(p, vec2(0.0));
    if (a < 0.01) discard;
    // Two tones: white, with a shaded band along the bottom right.
    vec3 col = mix(uCloudShade, uCloud, puffCover(p, vec2(-0.07, 0.1)));
    if (dot(normalize(vNormal), uSun) < -0.1) col = mix(col, uShade, 0.45);
    gl_FragColor = vec4(col, a);
  }
`

const haloFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uInner;
  uniform vec3 uOuter;
  uniform float uEdge; // dot(n, v) where the shell meets the planet's edge
  varying vec3 vNormal;
  varying vec3 vView;
  ${DITHER}
  void main() {
    // The inside of a shell a little bigger than the planet: strongest against the planet's edge,
    // gone at the shell's own edge, stronger on the day side.
    vec3 n = normalize(vNormal);
    float g = clamp(dot(n, normalize(vView)) / uEdge, 0.0, 1.0);
    float day = smoothstep(-0.6, 0.5, dot(n, uSun));
    float s = pow(g, 2.5) * (0.2 + 0.75 * day);
    float t = thr();
    if (s <= t) discard;
    gl_FragColor = vec4(s > t + 0.4 ? uOuter : uInner, 1.0);
  }
`

const skyVertex = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }
`

const skyFragment = /* glsl */ `
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uDark;
  uniform float uStarSize;
  uniform float uHazeAmount;
  uniform float uHazeScale; // bigger = smaller, busier clouds
  uniform float uHazeFrom;  // lower = more of the sky clouded
  uniform float uHazeCentre; // the haze's strength down the middle, as a share of its strength at the sides
  uniform float uKeep;
  uniform vec3 uBase;
  uniform vec3 uHaze;
  uniform vec3 uStar;
  ${DITHER}

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
  // Square stars on a grid of the given cell size; a few blink off now and then.
  bool star(vec2 p, float size, float rarity) {
    vec2 cell = floor(p / size);
    float h = hash(cell);
    // The hash bunches up near 1, so thin with a second, independent draw rather than by rarity.
    if (h < rarity || hash(cell + 17.3) > uKeep) return false;
    float seed = hash(cell + 31.7);
    return uTime < 0.0 || sin(uTime * (0.4 + seed * 1.6) + seed * 60.0) > -0.8; // uTime < 0: all lit
  }

  void main() {
    vec2 p = gl_FragCoord.xy;
    vec2 q = p / uRes.y;
    float t = thr();
    vec3 col = uBase;
    // Slow drifting haze: nebula in space, soft clouds on paper.
    float f = fbm(q * uHazeScale + vec2(uTime * 0.008, 0.0));
    float side = smoothstep(0.08, 0.42, abs(p.x / uRes.x - 0.5));
    if (smoothstep(uHazeFrom, uHazeFrom + 0.42, f) * uHazeAmount * mix(uHazeCentre, 1.0, side) > t) col = uHaze;
    if (uDark > 0.5 && (star(p, uStarSize, 0.9972) || star(p + 91.0, uStarSize * 2.0, 0.9993))) col = uStar;
    gl_FragColor = vec4(grain(col), 1.0);
  }
`

/** Share of a flight after which it counts as landed (the card shows). */
const ARRIVE = 0.7

export class IlloEarth {
  readonly renderer: THREE.WebGLRenderer
  private solo = false
  private skyOnly = false
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  private rig: GlobeRig
  private preset: IlloPreset
  private surfaceMat: THREE.ShaderMaterial
  private puffTurn = { value: 0 }
  private cell = { value: 1 }
  private skyMat: THREE.ShaderMaterial
  private reduce: boolean
  private canvas: HTMLCanvasElement
  private raf = 0
  private clock = new THREE.Clock()
  private cloudShift = 0
  private disposeFns: (() => void)[] = []
  private opts: IlloEarthOptions
  private pins: THREE.Vector3[] // the pinned places on the unit globe, before turning
  private size = { w: 1, h: 1 }
  private tmp = new THREE.Vector3()
  private sunOnGlobe = new THREE.Vector3() // the subsolar point, on the unit globe before turning
  private trail = new Trail('#ffffff')
  private viewT = 0 // 0 = hero framing, 1 = focus framing
  private away = { t: 0, from: 0, to: 0, start: 0, follow: false } // 0 = in view, 1 = gone up off the screen
  private awayDist = 1 // px the globe rises over its whole exit (`awayDistance`)
  private planet?: Planet // the small ringed planet of the footer view
  private flight?: {
    start: number
    duration: number
    from: { yaw: number; pitch: number; view: number }
    to: { yaw: number; pitch: number; view: number }
    onArrive?: () => void
  }
  private sunCheckedAt = -Infinity

  constructor(canvas: HTMLCanvasElement, opts: IlloEarthOptions) {
    const p = (this.preset = opts.preset)
    this.canvas = canvas
    this.reduce = !!opts.reducedMotion
    this.opts = opts
    this.pins = (opts.pins ?? []).map((p) => latLngToVec(p))
    // Alone, the globe stands upright (no tilt toward the viewer), the start place facing us.
    const lift = opts.solo || p.upright ? opts.start.lat : (p.lift ?? 30)
    this.rig = new GlobeRig(opts.start, opts.lift ?? lift, this.reduce)

    this.solo = !!opts.solo
    this.skyOnly = !!opts.skyOnly
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: this.solo, premultipliedAlpha: false, antialias: p.px === 0, powerPreference: 'high-performance' })
    if (this.solo) this.renderer.setClearColor(0x000000, 0)
    // No colour conversion anywhere: the palette goes to the screen as written.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    canvas.style.imageRendering = p.px > 0 ? 'pixelated' : ''

    const manager = new THREE.LoadingManager(() => opts.onReady?.())
    const loader = new THREE.TextureLoader(manager)
    const tex = (name: string) => {
      const t = loader.load(`${TEX}/${name}`)
      t.colorSpace = THREE.NoColorSpace
      t.wrapS = THREE.RepeatWrapping
      this.disposeFns.push(() => t.dispose())
      return t
    }

    const dither = { value: !p.dither ? 0 : p.halftone ? 2 : 1 }
    const grain = { value: p.grain ?? 0 }
    const x = p.extras
    const puff = { value: puffs() }
    const ranges = x ? rangesTexture() : null
    if (ranges) this.disposeFns.push(() => ranges.dispose())
    if (p.spin && !this.reduce) this.rig.idle = p.spin
    const sphere = new THREE.SphereGeometry(1, 160, 80)
    this.surfaceMat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: surfaceFragment,
      uniforms: {
        uDither: dither,
        uCell: this.cell,
        uGrain: grain,
        uDay: { value: tex('day.webp') },
        uOcean: { value: tex('ocean.webp') },
        uClouds: { value: tex('clouds.webp') },
        // Only loaded when the look has city lights (it's the one texture the day looks don't need).
        uNight: { value: p.lights ? tex('night.webp') : null },
        uLights: { value: p.lights?.amount ?? 0 },
        uLightCol: { value: raw(p.lights?.color ?? '#000000') },
        uLightGlow: { value: raw(p.lights?.glow ?? '#000000') },
        uRealSun: { value: p.realSun ? 1 : 0 },
        uSun: { value: SUN.clone() }, // turned with the globe every frame when the sun is real
        uO: { value: p.ocean.map(raw) },
        uPhoto: { value: KINDS.map((k) => new THREE.Vector3(...k.photo)) },
        uLand: { value: KINDS.map((k) => raw(p.land[k.kind])) },
        uIce: { value: raw(p.land.ice) },
        uShade: { value: raw(p.shade) },
        uLit: { value: raw(p.lit) },
        uInk: { value: raw(p.ink) },
        uCloud: { value: raw(p.cloud) },
        uCloudShade: { value: raw(p.cloudShade) },
        uRim: { value: raw(p.rim) },
        uBlur: { value: p.blur },
        uCoast: { value: p.coast },
        uOutline: { value: p.outline },
        uCloudShift: { value: 0 },
        uCloudCover: { value: p.cloudCover },
        uGlint: { value: p.glint },
        uRimAmount: { value: p.rimAmount },
        uExtras: { value: x ? 1 : 0 },
        uTime: { value: 0 },
        uRanges: { value: ranges },
        uPeakLight: { value: raw(x?.peak[0] ?? '#000000') },
        uPeakDark: { value: raw(x?.peak[1] ?? '#000000') },
        uPeakCap: { value: raw(x?.cap ?? '#000000') },
        uTree: { value: raw(x?.tree ?? '#000000') },
        uPuff: puff,
        uPuffTurn: this.puffTurn,
      },
    })
    this.rig.spin.add(new THREE.Mesh(sphere, this.surfaceMat))

    if (x) {
      // The cartoon clouds: a clear shell a little above the surface, so they slide over the
      // land as the globe turns and stand out past its edge.
      const puffMat = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: puffFragment,
        uniforms: {
          uSun: { value: SUN },
          uCloud: { value: raw(p.cloud) },
          uCloudShade: { value: raw(p.cloudShade) },
          uShade: { value: raw(p.shade) },
          uPuff: puff,
          uPuffTurn: this.puffTurn,
        },
        transparent: true,
        depthWrite: false,
      })
      const shell = new THREE.Mesh(sphere, puffMat)
      shell.scale.setScalar(1.03)
      this.rig.spin.add(shell)
      this.disposeFns.push(() => puffMat.dispose())
    }
    if (!opts.skyOnly) this.scene.add(this.rig.tilt)
    this.disposeFns.push(() => (sphere.dispose(), this.surfaceMat.dispose()))

    if (p.halo) {
      const HALO = 1.09
      const haloMat = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: haloFragment,
        uniforms: {
          uDither: dither,
        uCell: this.cell,
        uGrain: grain,
          uSun: { value: SUN },
          uInner: { value: raw(p.halo[0]) },
          uOuter: { value: raw(p.halo[1]) },
          uEdge: { value: -Math.sqrt(1 - 1 / (HALO * HALO)) },
        },
        side: THREE.BackSide,
      })
      const halo = new THREE.Mesh(new THREE.SphereGeometry(HALO, 96, 48), haloMat)
      if (!opts.skyOnly) this.scene.add(halo)
      this.disposeFns.push(() => (halo.geometry.dispose(), haloMat.dispose()))
    }

    // The sky: one flat sheet behind everything, drawn first.
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        // The sky always dithers (its haze has no clean edge to band on): in dots if the earth does.
        uDither: { value: p.halftone ? 2 : 1 },
        uCell: this.cell,
        uGrain: p.dark ? { value: 0 } : grain, // grain is a paper texture: keep night skies clean
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uDark: { value: p.dark ? 1 : 0 },
        uStarSize: { value: 1 },
        uHazeAmount: { value: p.sky.hazeAmount },
        uHazeScale: { value: p.sky.hazeScale ?? 1.7 },
        uHazeFrom: { value: p.sky.hazeFrom ?? 0.38 },
        uHazeCentre: { value: p.sky.hazeCentre ?? 1 },
        uKeep: { value: p.stars ?? 1 },
        uBase: { value: raw(p.sky.base) },
        uHaze: { value: raw(p.sky.haze) },
        uStar: { value: raw(p.sky.star) },
      },
      depthTest: false,
      depthWrite: false,
    })
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat)
    sky.frustumCulled = false
    sky.renderOrder = -1
    if (!this.solo) this.scene.add(sky)
    this.disposeFns.push(() => (sky.geometry.dispose(), this.skyMat.dispose()))

    // The footer's small planet, in the same dots as the earth (drawn only while it's out).
    if (!this.solo && !this.skyOnly) {
      const planet = new Planet(DITHER, { uDither: { value: p.halftone ? 2 : 1 }, uCell: this.cell, uGrain: { value: 0 } }, raw, this.reduce)
      planet.resize(window.innerWidth, window.innerHeight)
      this.planet = planet
      this.disposeFns.push(() => planet.dispose())
    }

    if (opts.drag !== false) this.disposeFns.push(this.rig.bind(canvas))
    this.rig.spin.add(this.trail.group)
    this.disposeFns.push(() => this.trail.dispose())
    this.resize()
    const onResize = () => this.resize()
    window.addEventListener('resize', onResize)
    this.disposeFns.push(() => window.removeEventListener('resize', onResize))
    this.loop()
  }

  private frame(w: number, h: number) {
    const f = this.preset.frame
    this.size = { w, h }
    if (this.solo) return frameSolo(this.camera, w, h)
    if (!f) {
      frameCamera(this.camera, w, h)
      this.opts.onLayout?.(h - screenRadius(w, h))
      return
    }
    const heroRadius = Math.min(h * f.radius, w * 0.62)
    // On tall phone screens keep the globe up in view instead of sunk at the bottom.
    const heroY = h > w ? Math.min(h * (1 + f.drop), h * 0.5 + heroRadius) : h * (1 + f.drop)
    // Focus: the whole globe, centred a little below the middle (clear of the nav).
    const focusRadius = Math.min(h * 0.4, w * 0.44)
    const focusY = h * 0.53
    const t = this.viewT
    const radius = heroRadius + (focusRadius - heroRadius) * t
    // Leaving (`leave`): the globe rises until it's clear of the top edge; the sky stays.
    const placedY = heroY + (focusY - heroY) * t
    this.awayDist = placedY + radius * 1.15
    const centreY = placedY - this.away.t * this.awayDist
    frameAt(this.camera, w, h, radius, centreY)
    this.opts.onLayout?.(heroY - heroRadius)
    // At the end of the rise this is 0: the section behind it lands at the top of the screen.
    this.opts.onAway?.(centreY + radius * 1.15, this.away.t)
  }

  /**
   * Bring the footer's small planet in from the right edge (`on`), or send it back out. `spot`:
   * where it sits, its centre in px from the top left and its radius in px.
   */
  setPlanet(on: boolean, spot?: { x: number; y: number; r: number }, instant = false) {
    if (!this.planet) return
    if (spot) this.planet.place(spot.x, spot.y, spot.r)
    this.planet.show(on, this.clock.elapsedTime, instant)
  }

  /** How far the globe rises over its whole exit, px: scrolled one to one, it moves with the page. */
  awayDistance() {
    return this.awayDist
  }

  /** Follow the scroll: the globe eases, frame by frame, to `t` of its exit (0 in place, 1 gone). */
  follow(t: number) {
    this.away = { t: this.away.t, from: this.away.t, to: t, start: this.clock.elapsedTime, follow: true }
    if (this.reduce) {
      this.away.t = t
      this.frame(this.size.w, this.size.h)
    }
  }

  /** Send the globe up and off the screen (`true`), or bring it back; the sky and stars stay. */
  leave(out: boolean) {
    const to = out ? 1 : 0
    if (this.away.to === to) return
    this.away = { t: this.away.t, from: this.away.t, to, start: this.clock.elapsedTime, follow: false }
    if (this.reduce) {
      this.away.t = to
      this.frame(this.size.w, this.size.h)
    }
  }

  private rise() {
    const a = this.away
    if (a.t === a.to) return
    if (a.follow) {
      // Smoothing the wheel's steps: a quarter of the way there each frame.
      a.t = Math.abs(a.to - a.t) < 0.0005 ? a.to : a.t + (a.to - a.t) * 0.25
      return this.frame(this.size.w, this.size.h)
    }
    const s = Math.min(1, (this.clock.elapsedTime - a.start) / 1.4)
    const e = s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2 // ease in-out
    a.t = s >= 1 ? a.to : a.from + (a.to - a.from) * e
    this.frame(this.size.w, this.size.h)
  }

  /**
   * Fly to a place: the globe turns in place to bring it to the front, moves to `view`, and draws `hop` (the line from the
   * place it left, dotted if asked; the previous line fades out). `onArrive` runs when it lands.
   * `speed` above 1 makes the flight, and the line with it, that many times quicker.
   */
  travel(to: LatLng, view: GlobeView, hop: [LatLng, LatLng] | null, onArrive?: () => void, dotted = false, speed = 1) {
    const p = this.preset
    const f = facing(to, view === 'hero' ? (p.lift ?? 30) : 0)
    // Turn the short way round.
    let yaw = f.yaw
    const turn = yaw - this.rig.yaw
    yaw = this.rig.yaw + (((turn % TAU) + TAU + Math.PI) % TAU) - Math.PI
    const from = { yaw: this.rig.yaw, pitch: this.rig.pitch, view: this.viewT }
    const target = { yaw, pitch: f.pitch, view: view === 'focus' ? 1 : 0 }
    const distance = Math.hypot(target.yaw - from.yaw, target.pitch - from.pitch) // radians, roughly
    this.trail.start(hop, dotted)
    const duration = this.reduce ? 0 : (0.9 + Math.min(1.1, distance * 0.45) + Math.abs(target.view - from.view) * 0.3) / speed
    this.flight = {
      start: this.clock.elapsedTime,
      duration,
      from,
      to: target,
      onArrive,
    }
    if (duration === 0) this.fly()
  }

  /** One step of the current flight (see `travel`). */
  private fly() {
    const fl = this.flight
    if (!fl) return
    const s = fl.duration ? Math.min(1, (this.clock.elapsedTime - fl.start) / fl.duration) : 1
    const e = easeInOut(s)
    const r = this.rig
    r.yaw = r.yawTarget = fl.from.yaw + (fl.to.yaw - fl.from.yaw) * e
    r.pitch = r.pitchTarget = fl.from.pitch + (fl.to.pitch - fl.from.pitch) * e
    this.viewT = fl.from.view + (fl.to.view - fl.from.view) * e
    // The new hop draws in a little behind the turn, so the dots lead the eye to the next place.
    this.trail.progress(s)
    this.frame(this.size.w, this.size.h)
    // "Arrived" a little before the turn has fully eased in, so the card is fading in as the globe
    // settles rather than after it.
    if (s >= ARRIVE && fl.onArrive) {
      const arrive = fl.onArrive
      fl.onArrive = undefined
      arrive()
    }
    if (s >= 1) this.flight = undefined
  }

  /**
   * Point the light at the real sun. The sun's place on the earth moves a quarter of a degree a
   * minute, so it's recomputed every few seconds; the globe's turn changes every frame.
   */
  private followSun() {
    const elapsed = this.clock.elapsedTime
    if (elapsed - this.sunCheckedAt > 5) {
      this.sunCheckedAt = elapsed
      latLngToVec(subsolarPoint(this.opts.time ?? new Date()), 1, this.sunOnGlobe)
    }
    this.rig.tilt.updateMatrixWorld()
    this.camera.updateMatrixWorld()
    this.surfaceMat.uniforms.uSun.value
      .copy(this.sunOnGlobe)
      .transformDirection(this.rig.spin.matrixWorld)
      .transformDirection(this.camera.matrixWorldInverse)
  }

  /** Tell the page where each pin is now (after the frame is drawn, so the turn is current). */
  private trackPins() {
    const onPin = this.opts.onPin
    if (!onPin) return
    this.pins.forEach((p, i) => {
      const world = this.tmp.copy(p).applyMatrix4(this.rig.spin.matrixWorld)
      const normal = world.clone().normalize()
      const facing = normal.dot(this.camera.position.clone().sub(world).normalize())
      world.project(this.camera)
      onPin(i, ((world.x + 1) / 2) * this.size.w, ((1 - world.y) / 2) * this.size.h, facing)
    })
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.planet?.resize(w, h)
    const px = this.preset.px
    if (px > 0) {
      // Drawn small and stretched back by an exact multiple, so every art pixel is the same size.
      const cw = Math.ceil(w / px)
      const ch = Math.ceil(h / px)
      this.renderer.setPixelRatio(1)
      this.renderer.setSize(cw, ch, false)
      this.canvas.style.width = `${cw * px}px`
      this.canvas.style.height = `${ch * px}px`
      this.frame(cw * px, ch * px)
      this.skyMat.uniforms.uRes.value.set(cw, ch)
      this.skyMat.uniforms.uStarSize.value = 1
    } else {
      // Halftone dots are hard-edged: draw them above the screen's resolution so they come out round,
      // up to double, but within a budget of drawn pixels: a big window at double size (an external
      // monitor: 2036×1299 became 4072×2598, 10.6M pixels a frame) dropped frames; at ~1.4× it holds.
      const dpr = this.preset.halftone
        ? Math.min(2, Math.max(1.25, Math.sqrt(HALFTONE_BUDGET / (w * h))))
        : Math.min(window.devicePixelRatio, 2)
      this.cell.value = (this.preset.halftone ?? 1) * dpr
      this.renderer.setPixelRatio(dpr)
      this.renderer.setSize(w, h, false)
      this.canvas.style.width = `${w}px`
      this.canvas.style.height = `${h}px`
      this.frame(w, h)
      this.skyMat.uniforms.uRes.value.set(w * dpr, h * dpr)
      this.skyMat.uniforms.uStarSize.value = 2 * dpr
    }
  }

  /** Stops drawing while a page covers the globe (Work, Resume), and starts again after. */
  setPaused(paused: boolean) {
    if (paused === this.paused) return
    this.paused = paused
    if (paused) cancelAnimationFrame(this.raf)
    else {
      this.clock.getDelta() // no jump in the animations for the time away
      this.loop()
    }
  }
  private paused = false
  private drawn = -Infinity

  private loop = (now = performance.now()) => {
    this.raf = requestAnimationFrame(this.loop)
    // At most ~80 frames a second: on a 120–165Hz screen every frame would be up to 2.75× the work
    // of a 60Hz one for no visible gain on this slow-moving art (a 165Hz screen draws every other
    // frame, ~82; 144Hz 72; 120Hz 60; 60Hz every frame). The page's own animations still run at the screen's rate.
    if (now - this.drawn < MIN_FRAME) return
    this.drawn = now
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.fly()
    this.rise()
    this.rig.update(dt)
    if (!this.reduce) this.cloudShift += dt / 1800
    this.surfaceMat.uniforms.uCloudShift.value = this.cloudShift
    const time = this.reduce ? 0 : this.clock.elapsedTime
    this.surfaceMat.uniforms.uTime.value = time
    this.puffTurn.value = time * 0.012
    this.skyMat.uniforms.uTime.value = this.skyOnly ? -1 : this.reduce ? 0 : this.clock.elapsedTime
    if (this.preset.realSun) this.followSun()
    this.renderer.render(this.scene, this.camera)
    const planet = this.planet
    if (planet) {
      planet.update(this.clock.elapsedTime, dt)
      if (planet.visible) {
        this.renderer.autoClear = false
        this.renderer.clearDepth()
        this.renderer.render(planet.scene, planet.camera)
        this.renderer.autoClear = true
      }
    }
    this.trackPins()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.disposeFns.forEach((f) => f())
    this.renderer.dispose()
  }
}
