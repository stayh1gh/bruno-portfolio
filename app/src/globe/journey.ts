import * as THREE from 'three'
import { latLngToVec, type LatLng } from './geo'

/**
 * The line from the place you left to the place you're flying to: a solid arc that leaves the
 * surface, rises (higher for longer hops) and lands. A white line with a thin blue stroke. Lives on
 * the turning globe, so it turns with it; the globe hides the parts behind it. Only the current hop
 * shows: starting a new one fades the old one out.
 */

const vertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vAlong;
  void main() {
    vAlong = uv.x; // 0 at the start of the hop, 1 at its end
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

// How much a fragment faces the camera tells how close it is to the tube's edge on screen: used to
// anti-alias the edges.
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uDashes; // 0 = solid
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vAlong;
  void main() {
    if (uDashes > 0.0 && fract(vAlong * uDashes) > 0.45) discard;
    float f = abs(dot(normalize(vNormal), normalize(vView)));
    gl_FragColor = vec4(uColor, smoothstep(0.0, 0.35, f) * uOpacity);
  }
`

/** Tube radii, in globe radii (the centred globe is ~210–330px across its radius). */
const LINE = 0.0036
const STROKE = 0.0068
const STROKE_COLOR = new THREE.Color('#2d9cdb')
/** Tube segments per radian of the hop. */
const DENSITY = 60
const RADIAL = 10
/** A dotted line's dash + gap, in globe radii along the arc. */
const DASH = 0.026

function arcCurve(from: LatLng, to: LatLng): { curve: THREE.CatmullRomCurve3; angle: number } | null {
  const a = latLngToVec(from)
  const b = latLngToVec(to)
  const angle = a.angleTo(b)
  if (angle < 1e-3) return null
  const n = Math.max(16, Math.ceil(angle * 40))
  const height = 0.05 + (0.32 * angle) / Math.PI
  const sin = Math.sin(angle)
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const s = i / n
    // Along the great circle (slerp), lifted off the surface in the middle.
    const p = a.clone().multiplyScalar(Math.sin((1 - s) * angle) / sin).addScaledVector(b, Math.sin(s * angle) / sin)
    points.push(p.normalize().multiplyScalar(1.004 + height * Math.sin(Math.PI * s)))
  }
  return { curve: new THREE.CatmullRomCurve3(points), angle }
}

type Hop = { meshes: THREE.Mesh[]; materials: THREE.ShaderMaterial[]; segments: number }

export class Trail {
  readonly group = new THREE.Group()
  private current?: Hop
  private leaving: Hop[] = []
  private color: THREE.Color

  constructor(color: string) {
    this.color = new THREE.Color(color)
  }

  private build(from: LatLng, to: LatLng, dotted: boolean): Hop | undefined {
    const arc = arcCurve(from, to)
    if (!arc) return undefined
    const segments = Math.max(24, Math.ceil(arc.angle * DENSITY))
    const hop: Hop = { meshes: [], materials: [], segments }
    const dashes = dotted ? Math.max(4, Math.round(arc.curve.getLength() / DASH)) : 0
    // Stroke first, so the line draws over it.
    for (const [radius, color, order] of [
      [STROKE, STROKE_COLOR, 1],
      [LINE, this.color, 2],
    ] as const) {
      const material = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uColor: { value: color }, uOpacity: { value: 1 }, uDashes: { value: dashes } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(arc.curve, segments, radius, RADIAL, false), material)
      mesh.frustumCulled = false
      mesh.renderOrder = order
      this.group.add(mesh)
      hop.meshes.push(mesh)
      hop.materials.push(material)
    }
    return hop
  }

  private drop(hop: Hop) {
    for (const m of hop.meshes) {
      this.group.remove(m)
      m.geometry.dispose()
    }
    for (const m of hop.materials) m.dispose()
  }

  /** Start drawing a new hop (or none), solid or dotted; the one showing fades out as `progress` runs. */
  start(hop: [LatLng, LatLng] | null, dotted = false) {
    for (const old of this.leaving) this.drop(old)
    this.leaving = this.current ? [this.current] : []
    this.current = hop ? this.build(hop[0], hop[1], dotted) : undefined
    this.progress(0)
  }

  /**
   * Where the flight is, 0…1: the new hop draws in a little behind the turn, so the line leads the
   * eye to the next place; the old one is gone in the first third.
   */
  progress(s: number) {
    const cur = this.current
    if (cur) {
      const t = Math.min(1, Math.max(0, (s - 0.1) / 0.8))
      const grown = Math.round(cur.segments * (t * t * (3 - 2 * t)))
      for (const m of cur.meshes) m.geometry.setDrawRange(0, grown * RADIAL * 6)
    }
    const fade = Math.max(0, 1 - s / 0.3)
    for (const old of this.leaving) for (const m of old.materials) m.uniforms.uOpacity.value = fade
    if (fade === 0 && this.leaving.length) {
      for (const old of this.leaving) this.drop(old)
      this.leaving = []
    }
  }

  dispose() {
    for (const old of this.leaving) this.drop(old)
    if (this.current) this.drop(this.current)
  }
}
