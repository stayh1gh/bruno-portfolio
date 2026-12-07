import * as THREE from 'three'

/**
 * Soft round stars on a far sphere around the scene: mostly tiny, a few brighter, each twinkling
 * at its own pace. Call `setDpr` on resize and `setTime` every frame.
 */

const vertex = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  uniform float uDpr;
  varying float vA;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uDpr;
    vA = (0.35 + 0.65 * aSeed) * (0.8 + 0.2 * sin(uTime * (0.4 + aSeed * 1.6) + aSeed * 40.0));
  }
`

const fragment = /* glsl */ `
  varying float vA;
  void main() {
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), a * vA);
  }
`

export class Stars {
  readonly points: THREE.Points
  private mat: THREE.ShaderMaterial

  constructor(count = 2600) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(geometry(count), this.mat)
  }

  setDpr(dpr: number) {
    this.mat.uniforms.uDpr.value = dpr
  }

  setTime(t: number) {
    this.mat.uniforms.uTime.value = t
  }

  dispose() {
    this.points.geometry.dispose()
    this.mat.dispose()
  }
}

function geometry(n: number) {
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
    const bright = rand() < 0.06
    size[i] = bright ? 2.4 + rand() * 1.4 : 0.9 + rand() * 1.1
    seed[i] = bright ? 0.8 + rand() * 0.2 : rand() * 0.6
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  return g
}
