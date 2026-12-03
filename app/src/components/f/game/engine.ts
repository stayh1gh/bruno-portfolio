import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GameMode } from '@/lib/game'
import type { GameSound } from '@/lib/game-sound'

/**
 * The hero's space game, in three.js. An on-rails flight: the ship stays on one plane (z = 0) and
 * only moves left/right and up/down; asteroids and rings come at it out of the dark.
 *
 * - 'auto': the ship flies itself. It wanders, steers around asteroids, goes through rings and
 *   shoots what is dead ahead. It cannot be hit, so the hero never shows a crash.
 * - 'play': the ship follows the pointer and the visitor shoots. Three lives; everything gets
 *   faster the longer the run lasts.
 * - 'over': no ship, the field keeps drifting behind the score card.
 *
 * What keeps a run from being the same minute over and over:
 * - Zones: the scenery changes every 15 to 25 seconds: open field → a dense belt of small rocks →
 *   a canyon of tall six-sided pillars → a run of gates along a winding line.
 * - Formations: in the open field, asteroids also arrive as a wall with one gap, a spiral or a V.
 * - Big asteroids split into two or three smaller ones when shot.
 * - Pickups: a shot asteroid sometimes leaves a shard (points), rapid fire or a shield.
 * - Gates in a row raise a multiplier (up to ×5) on everything scored; missing one resets it.
 * - Speed: stars stretch into streaks, the lens widens, and it kicks at every speed step. Two
 *   small square marks ahead of the ship show where the shots go.
 *
 * The ship model is Kenney's Space Kit "speeder C" (CC0), public/models/ship.glb, repainted. Everything
 * in the game is a shade of white (Bruno's call): no colour, only light. Asteroids, rings, lasers and sparks are made in code.
 */

export type GameEvents = {
  onScore: (score: number) => void
  onLives: (lives: number) => void
  onOver: (score: number) => void
  onSound: (name: GameSound, level?: number) => void
  /** The score multiplier changed (1 to MAX_MULT). */
  onMult: (mult: number) => void
  /** A short line for the HUD: a new zone, a pickup. */
  onNote: (text: string) => void
}

const CAM_Z = 14
const FOV = 38 // a long lens, so the ship does not look turned sideways near the edges
const FAR = -130 // where things appear
const BEHIND = 6 // where they are dropped, just before they would fill the camera
const LIVES = 3

const AUTO_SPEED = 30
const PLAY_SPEED = 38
const MAX_BOOST = 1.6 // top speed is (1 + this) × the starting speed
const BOOST_TIME = 75 // seconds to reach it
const LASER_SPEED = 170
const FIRE_EVERY = 0.15

const POINTS_ASTEROID = 10
const POINTS_RING = 50
const RING_R = 2.1 // corner to centre
const RING_SIDES = 10 // the rings are ten-sided, not round
const GATE_BANDS = 3 // rings in one gate
const GATE_GAP = 16 // distance between them
const PLANET_FAR = -900 // where a planet appears
const PLANET_PACE = 0.5 // how fast it comes, as a share of the asteroids' speed
const FIELD = 1.6 // asteroids fill an area this much wider than the screen, so plenty just pass by
const SWAY = 0.05 // how far the camera follows the ship, as a share of the ship's offset
const STEP_EVERY = 15 // seconds between speed steps (the camera kicks at each)
const SPLIT_OVER = 1.25 // asteroids bigger than this break into smaller ones when shot
const DROP_CHANCE = 0.14 // how often a shot asteroid leaves a pickup
const POINTS_SHARD = 25
const RAPID_TIME = 6 // seconds of rapid fire
const MAX_MULT = 5

type Zone = 'field' | 'belt' | 'canyon' | 'gates'
const ZONES: Zone[] = ['field', 'belt', 'canyon', 'gates']
const ZONE_TIME: Record<Zone, number> = { field: 24, belt: 16, canyon: 16, gates: 15 }
const ZONE_NAME: Record<Zone, string> = { field: 'Open space', belt: 'Asteroid belt', canyon: 'Canyon', gates: 'Gate run' }
const ZONE_ROCKS: Record<Zone, number> = { field: 1, belt: 0.45, canyon: 1.8, gates: 2.6 } // time between asteroids, × the usual
type PickupKind = 'shard' | 'rapid' | 'shield'

// The kit's four paints, as whites: body, the (orange) accent panels, trim and the cockpit glass.
const SHIP_WHITES: Record<string, number> = { metal: 0xf4f4f2, metalRed: 0xb9bbbe, metalDark: 0xd6d7d9, dark: 0x5c5e62 }

type Rock = { mesh: THREE.Mesh; r: number; spin: THREE.Vector3; drift: THREE.Vector2; alive: boolean }
type Pillar = { mesh: THREE.Mesh; w: number; alive: boolean }
type Pickup = { mesh: THREE.Mesh; kind: PickupKind; alive: boolean }
type Bolt = { mesh: THREE.Mesh; alive: boolean }
type Ring = { mesh: THREE.Group; mat: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial; core: THREE.MeshBasicMaterial; alive: boolean; passed: number }
type Planet = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; r: number; alive: boolean; age: number }
type Spark = { mesh: THREE.Mesh; v: THREE.Vector3; life: number; max: number }

/** A faceted rock: an 80-sided solid with every corner pushed in or out a little. */
function rockGeometry(seed: number) {
  const geo = new THREE.IcosahedronGeometry(1, 1)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    // The same corner appears in several triangles; a hash of its position keeps them together.
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed * 4.1) * 43758.5453
    v.multiplyScalar(0.8 + (h - Math.floor(h)) * 0.4)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

export function createGame(canvas: HTMLCanvasElement, events: GameEvents) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x06080c, 45, -FAR)
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1400)
  camera.position.set(0, 0, CAM_Z)

  // White light from above and in front, with a soft rim from behind.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x08090b, 0.8))
  const key = new THREE.DirectionalLight(0xffffff, 2.4)
  key.position.set(3, 6, 7)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xffffff, 0.9)
  rim.position.set(-4, -2, -8)
  scene.add(rim)

  // Half the width and height of what the camera sees on the ship's plane.
  const bounds = { w: 1, h: 1 }
  let shipScale = 0.6

  // ---- Ship -------------------------------------------------------------------------------
  const ship = new THREE.Group() // position
  const body = new THREE.Group() // banking
  ship.add(body)
  scene.add(ship)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const flameGeo = new THREE.ConeGeometry(0.11, 1, 4, 1, true)
  flameGeo.rotateX(Math.PI / 2) // point back, toward the camera
  flameGeo.translate(0, 0, 0.5)
  const flames = [-0.36, 0.36].map((x) => {
    const m = new THREE.Mesh(flameGeo, flameMat)
    m.position.set(x, 0.3, 0.95)
    body.add(m)
    return m
  })
  let disposed = false
  new GLTFLoader().load('/models/ship.glb', (gltf) => {
    if (disposed) return
    const model = gltf.scene
    model.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const mat = m as THREE.MeshStandardMaterial
        mat.color.set(SHIP_WHITES[mat.name] ?? 0xe6e6e6)
        mat.metalness = 0.15
        mat.roughness = 0.6
      }
    })
    // The kit's ships already point into the screen (-z), which is the way ours flies.
    // Its origin is off to one side: centre it, then put the flames at its back.
    const box = new THREE.Box3().setFromObject(model)
    const mid = box.getCenter(new THREE.Vector3())
    model.position.sub(mid)
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5)
    flames.forEach((f, i) => f.position.set((i ? 1 : -1) * half.x * 0.36, -half.y * 0.2, half.z * 0.82))
    body.add(model)
  })

  // ---- Asteroids --------------------------------------------------------------------------
  const rockGeos = [rockGeometry(1), rockGeometry(2), rockGeometry(3), rockGeometry(4)]
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, flatShading: true, roughness: 0.95, metalness: 0 })
  const rocks: Rock[] = Array.from({ length: 160 }, (_, i) => {
    const mesh = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, r: 1, spin: new THREE.Vector3(), drift: new THREE.Vector2(), alive: false }
  })

  // ---- Pillars (the canyon) ---------------------------------------------------------------
  // Tall six-sided columns that stand on both sides of the way through, top to bottom of the view.
  const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 6)
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd8d8d6, flatShading: true, roughness: 0.95, metalness: 0 })
  const pillars: Pillar[] = Array.from({ length: 40 }, () => {
    const mesh = new THREE.Mesh(pillarGeo, pillarMat)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, w: 1, alive: false }
  })

  // ---- Pickups ----------------------------------------------------------------------------
  // Told apart by shape, since everything is white: a shard is an eight-sided crystal, rapid fire
  // is a three-sided dart, a shield is a small ten-sided ring.
  const pickupGeos: Record<PickupKind, THREE.BufferGeometry> = {
    shard: new THREE.OctahedronGeometry(0.42),
    rapid: new THREE.ConeGeometry(0.36, 0.9, 3),
    shield: new THREE.TorusGeometry(0.42, 0.1, 4, RING_SIDES),
  }
  pickupGeos.rapid.rotateX(-Math.PI / 2)
  const pickupMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, flatShading: true, roughness: 0.4, fog: false })
  const pickups: Pickup[] = Array.from({ length: 8 }, () => {
    const mesh = new THREE.Mesh(pickupGeos.shard, pickupMat)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, kind: 'shard' as PickupKind, alive: false }
  })

  // ---- Speed streaks ----------------------------------------------------------------------
  // Thin lines all around the way ahead. At cruising speed they are too short to see; the faster
  // the run, the longer and brighter they get.
  const streakGeo = new THREE.BoxGeometry(0.022, 0.022, 1)
  const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const streaks = Array.from({ length: 70 }, () => {
    const mesh = new THREE.Mesh(streakGeo, streakMat)
    mesh.position.set(0, 0, FAR + Math.random() * (BEHIND - FAR))
    scene.add(mesh)
    return mesh
  })
  const placeStreak = (mesh: THREE.Mesh) => {
    mesh.position.x = (Math.random() * 2 - 1) * bounds.w * FIELD * 1.2
    mesh.position.y = (Math.random() * 2 - 1) * bounds.h * FIELD * 1.2
  }

  // ---- Reticle ----------------------------------------------------------------------------
  // Two small squares straight ahead of the ship, one near and one far: shots pass through both.
  const reticleGeo = new THREE.RingGeometry(0.44, 0.52, 4)
  const reticleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })
  const reticles = [-34, -72].map((z, i) => {
    const mesh = new THREE.Mesh(reticleGeo, reticleMat)
    mesh.position.z = z
    mesh.rotation.z = Math.PI / 4
    mesh.scale.setScalar(i ? 1.25 : 1)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })

  // ---- Shield -----------------------------------------------------------------------------
  const shieldMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const shieldMesh = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.035, 4, RING_SIDES), shieldMat)
  shieldMesh.visible = false
  ship.add(shieldMesh)

  // ---- Lasers -----------------------------------------------------------------------------
  const boltGeo = new THREE.BoxGeometry(0.07, 0.07, 2.4)
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const bolts: Bolt[] = Array.from({ length: 28 }, () => {
    const mesh = new THREE.Mesh(boltGeo, boltMat)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, alive: false }
  })

  // ---- Rings ------------------------------------------------------------------------------
  // A ring is a gate: three chunky ten-sided bands in a row, each turned a little from the last, so
  // flying in feels like entering a short tunnel. The bands are solid and faceted (lit, flat
  // shaded) and give off their own light; each has a soft halo, and the last one holds a faint
  // glowing core. No fog on any of it, so a gate shines from far away.
  const bandGeo = new THREE.TorusGeometry(RING_R, 0.13, 4, RING_SIDES)
  const haloGeo = new THREE.TorusGeometry(RING_R, 0.32, 4, RING_SIDES)
  const coreGeo = new THREE.CircleGeometry(RING_R * 0.9, RING_SIDES)
  const rings: Ring[] = Array.from({ length: 6 }, () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xc4c4c4, emissive: 0xffffff, emissiveIntensity: 0.12, flatShading: true, roughness: 0.6, transparent: true, fog: false })
    const glow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    const core = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    const mesh = new THREE.Group()
    for (let i = 0; i < GATE_BANDS; i++) {
      const band = new THREE.Mesh(bandGeo, mat)
      band.position.z = -i * GATE_GAP
      band.rotation.z = i * 0.26
      band.add(new THREE.Mesh(haloGeo, glow))
      mesh.add(band)
    }
    const disc = new THREE.Mesh(coreGeo, core)
    disc.position.z = -(GATE_BANDS - 1) * GATE_GAP
    disc.rotation.z = (GATE_BANDS - 1) * 0.26
    mesh.add(disc)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, mat, glow, core, alive: false, passed: 0 }
  })

  // ---- Planets -----------------------------------------------------------------------------
  // Huge faceted worlds that we fly past. Each one appears far ahead near a top corner, already so
  // big that only part of it is in view, then grows and slides out through that corner as we
  // pass it; the next comes on the other side. Scenery only: dim, far behind everything.
  const planetGeo = new THREE.IcosahedronGeometry(1, 3)
  // They are so far away that the camera's own moves (its lean after the ship, its roll, the shake,
  // the lens widening) must not move them: `sky` follows the camera and undoes each of those.
  const sky = new THREE.Group()
  scene.add(sky)
  const planets: Planet[] = Array.from({ length: 2 }, () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x505052, flatShading: true, roughness: 1, metalness: 0, transparent: true, opacity: 0, fog: false })
    const mesh = new THREE.Mesh(planetGeo, mat)
    mesh.visible = false
    sky.add(mesh)
    return { mesh, mat, r: 1, alive: false, age: 0 }
  })
  let nextPlanet = 0
  let planetSide = Math.random() < 0.5 ? -1 : 1
  const spawnPlanet = () => {
    const planet = planets.find((p) => !p.alive)
    if (!planet) return
    planet.alive = true
    planet.age = 0
    planetSide = -planetSide // one side, then the other
    // Placed by what the camera sees at that distance: its centre just inside a top corner.
    const reachH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (CAM_Z - PLANET_FAR)
    const reachW = reachH * camera.aspect
    planet.r = Math.min(reachH, reachW * 1.3) * (0.4 + Math.random() * 0.2)
    planet.mesh.position.set(planetSide * reachW * (0.8 + Math.random() * 0.25), reachH * (0.7 + Math.random() * 0.3), PLANET_FAR)
    planet.mesh.scale.setScalar(planet.r)
    planet.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    planet.mat.opacity = 0
    planet.mesh.visible = true
  }

  // ---- Sparks (explosions) ----------------------------------------------------------------
  const sparkGeo = new THREE.TetrahedronGeometry(0.16)
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const sparks: Spark[] = Array.from({ length: 90 }, () => {
    const mesh = new THREE.Mesh(sparkGeo, sparkMat)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, v: new THREE.Vector3(), life: 0, max: 1 }
  })
  let sparkAt = 0
  const burst = (x: number, y: number, z: number, n: number, power: number) => {
    for (let i = 0; i < n; i++) {
      const s = sparks[sparkAt++ % sparks.length]
      s.mesh.position.set(x, y, z)
      s.mesh.visible = true
      s.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(power * (0.4 + Math.random()))
      s.max = s.life = 0.35 + Math.random() * 0.35
      s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0)
    }
  }

  // ---- State ------------------------------------------------------------------------------
  let mode: GameMode = 'auto'
  let score = 0
  let lives = LIVES
  let runTime = 0 // seconds in the current run
  let clock = 0
  let speed = AUTO_SPEED
  let safe = 0 // seconds the ship cannot be hit
  let shake = 0
  let nextRock = 0.4
  let nextRing = 3
  let cooldown = 0
  let firing = false
  let zoneAt = 0 // index into ZONES
  let zoneLeft = ZONE_TIME.field
  let nextFormation = 7
  let nextPillar = 0
  let pillarSide = 1
  let gateT = Math.random() * 10 // where along the winding line the next gate of a gate run goes
  let streak = 0 // gates flown through in a row
  let mult = 1
  let shield = false
  let rapid = 0 // seconds of rapid fire left
  let stepAt = 0 // speed steps reached this run
  let kick = 0 // the lens kick at a speed step, fading from 1
  const target = new THREE.Vector2(0, 0.6)
  const pointer = new THREE.Vector2(0, 0)
  const vel = new THREE.Vector2()
  const push = new THREE.Vector2()

  /** Put an asteroid in the field. */
  const placeRock = (x: number, y: number, z: number, r: number) => {
    const rock = rocks.find((k) => !k.alive)
    if (!rock) return null
    rock.alive = true
    rock.r = r
    rock.drift.set(0, 0)
    rock.mesh.position.set(x, y, z)
    rock.mesh.scale.setScalar(r)
    rock.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    rock.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6)
    rock.mesh.visible = true
    return rock
  }
  const spawnRock = () => {
    const zone = mode === 'auto' ? 'field' : ZONES[zoneAt]
    // While playing, some are sent straight at the ship so staying still is never safe.
    if (mode === 'play' && Math.random() < 0.07) {
      placeRock(ship.position.x + (Math.random() - 0.5) * 1.5, ship.position.y + (Math.random() - 0.5) * 1.5, FAR, 0.55 + Math.random() * 0.6)
      return
    }
    // The belt is many small ones, close in and drifting; the canyon keeps them between the pillars.
    const r = zone === 'belt' ? 0.4 + Math.random() * 0.65 : 0.55 + Math.random() * Math.random() * 1.5
    const wide = zone === 'belt' ? 1.25 : zone === 'canyon' ? 0.6 : FIELD
    const rock = placeRock((Math.random() * 2 - 1) * bounds.w * wide, (Math.random() * 2 - 1) * bounds.h * (zone === 'belt' ? 1.25 : FIELD), FAR, r)
    if (rock && zone === 'belt') rock.drift.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4)
  }
  const killRock = (rock: Rock, loud: boolean) => {
    rock.alive = false
    rock.mesh.visible = false
    if (loud) burst(rock.mesh.position.x, rock.mesh.position.y, rock.mesh.position.z, 9, 5 + rock.r * 3)
  }
  /** Shot: a big one breaks into two or three smaller ones that fly apart; any may leave a pickup. */
  const shootRock = (rock: Rock) => {
    killRock(rock, true)
    const p = rock.mesh.position
    if (rock.r > SPLIT_OVER) {
      const n = rock.r > 1.7 ? 3 : 2
      const turn = Math.random() * Math.PI * 2
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2
        const piece = placeRock(p.x + Math.cos(a) * rock.r * 0.4, p.y + Math.sin(a) * rock.r * 0.4, p.z, rock.r * 0.52)
        piece?.drift.set(Math.cos(a) * (2 + Math.random() * 2), Math.sin(a) * (2 + Math.random() * 2))
      }
    } else if (mode === 'play' && Math.random() < DROP_CHANCE) {
      const pickup = pickups.find((k) => !k.alive)
      if (!pickup) return
      const roll = Math.random()
      pickup.kind = roll < 0.68 ? 'shard' : roll < 0.84 ? 'rapid' : 'shield'
      if (pickup.kind === 'shield' && shield) pickup.kind = 'shard'
      pickup.alive = true
      pickup.mesh.geometry = pickupGeos[pickup.kind]
      pickup.mesh.position.copy(p)
      pickup.mesh.visible = true
    }
  }

  /** Asteroids in a pattern, for the open field: a wall with one gap, a spiral, or a V. */
  const spawnFormation = () => {
    const kind = Math.floor(Math.random() * 3)
    const cx = (Math.random() * 2 - 1) * bounds.w * 0.45
    const cy = (Math.random() * 2 - 1) * bounds.h * 0.4
    if (kind === 0) {
      const gap = 2.5
      for (let x = -bounds.w; x <= bounds.w; x += gap) {
        for (let y = -bounds.h; y <= bounds.h; y += gap) {
          if (Math.hypot(x - cx, y - cy) < 2.9) continue // the way through
          placeRock(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, FAR + (Math.random() - 0.5) * 2, 0.7 + Math.random() * 0.25)
        }
      }
    } else if (kind === 1) {
      const turn = Math.random() * 6
      for (let i = 0; i < 16; i++) {
        const a = turn + i * 0.7
        placeRock(cx + Math.cos(a) * 2.7, cy + Math.sin(a) * 2.7, FAR - i * 4, 0.75)
      }
    } else {
      for (let i = 0; i < 5; i++) {
        for (const side of i ? [-1, 1] : [1]) placeRock(cx + side * i * 1.5, cy, FAR - i * 5, 0.8)
      }
    }
  }

  const spawnPillar = () => {
    const pillar = pillars.find((k) => !k.alive)
    if (!pillar) return
    pillar.alive = true
    pillarSide = -pillarSide
    pillar.w = 0.7 + Math.random() * 0.9
    // Its inner face is somewhere between well inside the view and just outside it.
    const x = pillarSide * (bounds.w * (0.62 + Math.random() * 0.6) + pillar.w)
    pillar.mesh.position.set(x, (Math.random() - 0.5) * bounds.h, FAR)
    pillar.mesh.scale.set(pillar.w, bounds.h * 3.4, pillar.w)
    pillar.mesh.rotation.set(0, Math.random() * 6, (Math.random() - 0.5) * 0.14)
    pillar.mesh.visible = true
  }

  const setStreak = (n: number) => {
    streak = n
    const next = Math.min(MAX_MULT, 1 + streak)
    if (next === mult) return
    mult = next
    events.onMult(mult)
  }
  const nextZone = () => {
    zoneAt = (zoneAt + 1) % ZONES.length
    const zone = ZONES[zoneAt]
    zoneLeft = ZONE_TIME[zone] * (mode === 'play' ? 1 : zone === 'field' ? 1.4 : 0.8)
    nextFormation = 5
    if (mode === 'play') events.onNote(ZONE_NAME[zone])
  }

  const spawnRing = (x?: number, y?: number) => {
    const ring = rings.find((r) => !r.alive)
    if (!ring) return
    ring.alive = true
    ring.passed = 0
    ring.mat.opacity = 0
    ring.glow.opacity = 0
    ring.core.opacity = 0
    ring.mat.emissiveIntensity = 0.12
    ring.mesh.scale.setScalar(1)
    ring.mesh.position.set(x ?? (Math.random() * 2 - 1) * bounds.w * 0.62, y ?? (Math.random() * 2 - 1) * bounds.h * 0.55, FAR)
    ring.mesh.visible = true
  }

  /** Each band of a gate is dropped as it reaches the camera, so it never fills the screen. */
  const hidePassedBands = (ring: Ring) => {
    for (const part of ring.mesh.children) part.visible = ring.mesh.position.z + part.position.z < BEHIND - 2
  }

  const fire = () => {
    cooldown = rapid > 0 ? FIRE_EVERY * 0.45 : FIRE_EVERY
    sound('laser')
    for (const side of [-1, 1]) {
      const bolt = bolts.find((b) => !b.alive)
      if (!bolt) return
      bolt.alive = true
      bolt.mesh.position.set(ship.position.x + side * 0.72 * shipScale, ship.position.y + 0.1, -1.4)
      bolt.mesh.visible = true
    }
  }

  /** Sounds are for the visitor's own flight; the autopilot is silent. */
  const sound = (name: GameSound, level?: number) => {
    if (mode === 'play') events.onSound(name, level)
  }

  const addScore = (n: number) => {
    if (mode !== 'play') return
    score += n * mult
    events.onScore(score)
  }

  /** Autopilot: wander, lean toward the next ring, and get out of the way of anything close. */
  const steer = () => {
    target.set(
      Math.sin(clock * 0.31) * bounds.w * 0.5 + Math.sin(clock * 0.13 + 1) * bounds.w * 0.18,
      bounds.h * 0.2 + Math.sin(clock * 0.23 + 2) * bounds.h * 0.32,
    )
    let ring: Ring | null = null
    for (const r of rings) if (r.alive && !r.passed && r.mesh.position.z > -85 && (!ring || r.mesh.position.z > ring.mesh.position.z)) ring = r
    if (ring) target.set(ring.mesh.position.x, ring.mesh.position.y)
    push.set(0, 0)
    for (const rock of rocks) {
      const p = rock.mesh.position
      if (!rock.alive || p.z < -70 || p.z > 3) continue
      let dx = ship.position.x - p.x
      let dy = ship.position.y - p.y
      let d = Math.hypot(dx, dy)
      const room = rock.r + 2.1
      if (d > room) continue
      if (d < 0.01) {
        dx = 1
        dy = 0
        d = 1
      }
      const w = (1 - d / room) * (1 + p.z / 70)
      push.x += (dx / d) * w * 7
      push.y += (dy / d) * w * 7
      // Dead ahead and still far: shoot it.
      if (d < rock.r + 0.5 && p.z < -14 && cooldown <= 0) fire()
    }
    target.add(push)
  }

  const hitShip = (rock: Rock | null) => {
    if (rock) killRock(rock, true)
    burst(ship.position.x, ship.position.y, 0, 14, 7)
    if (shield) {
      // The shield takes this one.
      shield = false
      safe = 1
      shake = 0.25
      sound('shield')
      return
    }
    shake = 0.45
    lives -= 1
    events.onLives(lives)
    if (lives > 0) {
      sound('hit')
      safe = 1.8
      return
    }
    burst(ship.position.x, ship.position.y, 0, 30, 11)
    firing = false
    sound('over')
    mode = 'over'
    ship.visible = false
    events.onOver(score)
  }

  const step = (dt: number) => {
    clock += dt
    if (mode === 'play') runTime += dt
    const boost = mode === 'play' ? 1 + Math.min(MAX_BOOST, (runTime / BOOST_TIME) * MAX_BOOST) : 1
    const want = mode === 'play' ? PLAY_SPEED * boost : AUTO_SPEED
    speed += (want - speed) * (1 - Math.exp(-dt * 2))
    cooldown -= dt
    safe -= dt
    rapid -= dt
    kick *= Math.exp(-dt * 2.2)
    if (mode === 'play' && Math.floor(runTime / STEP_EVERY) > stepAt) {
      stepAt = Math.floor(runTime / STEP_EVERY)
      kick = 1
      sound('step')
    }
    // Behind the hero text the sky stays calm: open space only, a few rocks, a ring now and then.
    // Zones, formations and the thick of it are for whoever takes the wheel.
    const calm = mode === 'auto'
    if (!calm) {
      zoneLeft -= dt
      if (zoneLeft <= 0) nextZone()
    }
    const zone: Zone = calm ? 'field' : ZONES[zoneAt]

    // Ship: ease toward where it should be, and bank into the turn.
    if (mode === 'auto') steer()
    else if (mode === 'play') {
      target.copy(pointer)
      if (firing && cooldown <= 0) fire()
    }
    target.x = THREE.MathUtils.clamp(target.x, -bounds.w * 0.98, bounds.w * 0.98)
    target.y = THREE.MathUtils.clamp(target.y, -bounds.h * 0.94, bounds.h * 0.94)
    if (mode !== 'over') {
      const k = 1 - Math.exp(-dt * (mode === 'play' ? 11 : 2.4))
      const dx = (target.x - ship.position.x) * k
      const dy = (target.y - ship.position.y) * k
      ship.position.x += dx
      ship.position.y += dy
      const kv = 1 - Math.exp(-dt * 8)
      vel.x += (dx / Math.max(dt, 0.001) - vel.x) * kv
      vel.y += (dy / Math.max(dt, 0.001) - vel.y) * kv
      body.rotation.z = THREE.MathUtils.clamp(-vel.x * 0.07, -0.9, 0.9)
      body.rotation.y = THREE.MathUtils.clamp(-vel.x * 0.02, -0.3, 0.3)
      body.rotation.x = 0.22 + THREE.MathUtils.clamp(vel.y * 0.035, -0.4, 0.4)
      ship.position.z = Math.sin(clock * 1.7) * 0.06
      // Blink while it cannot be hit (after losing a life).
      ship.visible = mode === 'auto' || safe <= 0 || Math.floor(clock * 12) % 2 === 0
      const flicker = 0.75 + Math.random() * 0.35 + (speed / PLAY_SPEED - 1) * 0.5
      for (const f of flames) f.scale.set(1, 1, flicker)
      shieldMesh.visible = shield
      shieldMesh.rotation.z += dt * 0.8
      shieldMat.opacity = 0.35 + 0.2 * Math.sin(clock * 5)
    }
    for (const mark of reticles) {
      mark.visible = mode === 'play'
      mark.position.x = ship.position.x
      mark.position.y = ship.position.y
    }

    // Speed streaks.
    const fast = Math.max(0, speed - AUTO_SPEED)
    streakMat.opacity = Math.min(0.55, fast / 60 + kick * 0.25)
    for (const mesh of streaks) {
      mesh.position.z += speed * 1.6 * dt
      mesh.scale.z = 0.05 + fast * 0.17 + kick * 4
      if (mesh.position.z > BEHIND) {
        mesh.position.z = FAR
        placeStreak(mesh)
      }
    }

    // Asteroids.
    nextRock -= dt
    if (nextRock <= 0) {
      spawnRock()
      nextRock = (mode === 'play' ? (0.24 + Math.random() * 0.2) / Math.pow(boost, 0.9) : 0.75 + Math.random() * 0.7) * ZONE_ROCKS[zone]
    }
    if (zone === 'field' && !calm) {
      nextFormation -= dt
      if (nextFormation <= 0) {
        spawnFormation()
        nextFormation = (8 + Math.random() * 5) / Math.sqrt(boost)
      }
    }
    for (const rock of rocks) {
      if (!rock.alive) continue
      const p = rock.mesh.position
      p.z += speed * dt
      p.x += rock.drift.x * dt
      p.y += rock.drift.y * dt
      rock.mesh.rotation.x += rock.spin.x * dt
      rock.mesh.rotation.y += rock.spin.y * dt
      rock.mesh.rotation.z += rock.spin.z * dt
      if (p.z > BEHIND) killRock(rock, false)
      else if (mode === 'play' && safe <= 0 && Math.abs(p.z) < rock.r + 0.7 && Math.hypot(p.x - ship.position.x, p.y - ship.position.y) < rock.r * 0.78 + 0.5 * shipScale) hitShip(rock)
    }

    // Pillars (the canyon).
    if (zone === 'canyon' && mode !== 'auto') {
      nextPillar -= dt
      if (nextPillar <= 0) {
        spawnPillar()
        nextPillar = 9 / speed // one every 9 units of the way, whatever the speed
      }
    }
    for (const pillar of pillars) {
      if (!pillar.alive) continue
      // Behind the hero text they are too much: only while someone is flying.
      if (mode === 'auto') {
        pillar.alive = false
        pillar.mesh.visible = false
        continue
      }
      const p = pillar.mesh.position
      p.z += speed * dt
      if (p.z > BEHIND) {
        pillar.alive = false
        pillar.mesh.visible = false
      } else if (mode === 'play' && safe <= 0 && Math.abs(p.z) < pillar.w + 0.6 && Math.abs(p.x - ship.position.x) < pillar.w * 0.87 + 0.45 * shipScale) hitShip(null)
    }

    // Pickups: they come with the field, lean toward the ship when close, and are taken on touch.
    for (const pickup of pickups) {
      if (!pickup.alive) continue
      const p = pickup.mesh.position
      p.z += speed * dt
      pickup.mesh.rotation.y += dt * 3
      pickup.mesh.rotation.x += dt * 1.3
      pickup.mesh.scale.setScalar(1 + 0.15 * Math.sin(clock * 8))
      if (p.z > -40 && mode === 'play') {
        const pull = 1 - Math.exp(-dt * 2.2)
        p.x += (ship.position.x - p.x) * pull
        p.y += (ship.position.y - p.y) * pull
      }
      const taken = mode === 'play' && Math.abs(p.z) < 1.6 && Math.hypot(p.x - ship.position.x, p.y - ship.position.y) < 1.5
      if (taken) {
        burst(p.x, p.y, 0, 8, 5)
        if (pickup.kind === 'shard') {
          addScore(POINTS_SHARD)
          sound('pickup')
        } else if (pickup.kind === 'rapid') {
          rapid = RAPID_TIME
          sound('power')
          events.onNote('Rapid fire')
        } else {
          shield = true
          sound('power')
          events.onNote('Shield')
        }
      }
      if (taken || p.z > BEHIND || mode !== 'play') {
        pickup.alive = false
        pickup.mesh.visible = false
      }
    }

    // Lasers.
    for (const bolt of bolts) {
      if (!bolt.alive) continue
      const p = bolt.mesh.position
      const from = p.z
      p.z -= LASER_SPEED * dt
      let hit = false
      for (const rock of rocks) {
        if (!rock.alive) continue
        const q = rock.mesh.position
        if (q.z > from + rock.r + 1.2 || q.z < p.z - rock.r - 1.2 - speed * dt) continue
        if (Math.hypot(q.x - p.x, q.y - p.y) > rock.r + 0.45) continue
        shootRock(rock)
        sound('boom')
        addScore(POINTS_ASTEROID)
        hit = true
        break
      }
      if (hit || p.z < FAR + 10) {
        bolt.alive = false
        bolt.mesh.visible = false
      }
    }

    // Rings.
    nextRing -= dt
    if (nextRing <= 0) {
      if (zone === 'gates') {
        // A gate run: one after another along a winding line.
        gateT += 1
        spawnRing(Math.sin(gateT * 0.9) * bounds.w * 0.5, Math.sin(gateT * 0.6 + 1) * bounds.h * 0.42)
        nextRing = 62 / speed
      } else {
        spawnRing()
        nextRing = ((mode === 'play' ? 4.5 + Math.random() * 3 : 14 + Math.random() * 8) / Math.sqrt(boost)) * (zone === 'belt' ? 1.6 : 1)
      }
    }
    for (const ring of rings) {
      if (!ring.alive) continue
      const p = ring.mesh.position
      if (ring.passed) {
        // Flown into: the gate flares, the ship goes on through the rest of it, and it fades.
        ring.passed += dt
        p.z += speed * dt
        const left = Math.max(0, 1 - ring.passed / 0.7)
        ring.mat.emissiveIntensity = 0.12 + 0.9 * left
        ring.mat.opacity = left
        ring.glow.opacity = left * 0.22
        ring.core.opacity = left * 0.1
        hidePassedBands(ring)
        if (left <= 0) {
          ring.alive = false
          ring.mesh.visible = false
        }
        continue
      }
      const before = p.z
      p.z += speed * dt
      ring.mesh.rotation.z += dt * 0.25
      // It fades in far away and pulses gently as it comes.
      const seen = THREE.MathUtils.clamp((p.z - FAR) / 35, 0, 1)
      hidePassedBands(ring)
      const pulse = 0.5 + 0.5 * Math.sin(clock * 6)
      ring.mat.opacity = seen
      ring.mat.emissiveIntensity = 0.12 + 0.1 * pulse
      ring.glow.opacity = seen * (0.05 + 0.04 * pulse)
      ring.core.opacity = seen * (0.015 + 0.02 * pulse)
      const reached = before < 0 && p.z >= 0
      if (reached && mode !== 'over' && Math.hypot(p.x - ship.position.x, p.y - ship.position.y) < RING_R * 0.95 - 0.3) {
        ring.passed = 0.0001
        // Sparks thrown from around the first band.
        for (let i = 0; i < 6; i++) {
          const a = ring.mesh.rotation.z + (i * Math.PI) / 3
          burst(p.x + Math.cos(a) * RING_R, p.y + Math.sin(a) * RING_R, 0, 3, 6)
        }
        if (mode === 'play') shake = Math.max(shake, 0.12)
        if (mode === 'play') setStreak(streak + 1)
        sound('ring', streak - 1)
        addScore(POINTS_RING)
      } else if (reached && mode === 'play') {
        setStreak(0) // missed: the multiplier goes back to ×1
      } else if (p.z > BEHIND + GATE_BANDS * GATE_GAP) {
        ring.alive = false
        ring.mesh.visible = false
      }
    }

    // Planets: they come toward us slowly and leave through the corner they started near.
    nextPlanet -= dt
    if (nextPlanet <= 0) {
      spawnPlanet()
      nextPlanet = 22 + Math.random() * 8
    }
    for (const planet of planets) {
      if (!planet.alive) continue
      const p = planet.mesh.position
      planet.age += dt
      p.z += speed * PLANET_PACE * dt
      planet.mesh.rotation.y += dt * 0.012
      planet.mat.opacity = Math.min(1, planet.age / 5)
      // Gone once all of it is past the top of the view.
      const reachH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (CAM_Z - p.z)
      if (p.y - planet.r > reachH || p.z > -planet.r) {
        planet.alive = false
        planet.mesh.visible = false
      }
    }

    // Sparks.
    for (const s of sparks) {
      if (s.life <= 0) continue
      s.life -= dt
      s.mesh.position.addScaledVector(s.v, dt)
      s.mesh.position.z += speed * dt * 0.5
      s.mesh.scale.setScalar(Math.max(0, s.life / s.max))
      if (s.life <= 0) s.mesh.visible = false
    }

    // Camera: it leans a little after the ship, and the lens widens with speed (plus a kick at each
    // speed step). The camera moves in as the lens widens, so the ship's own plane stays the same
    // size on screen and the ship stays under the pointer; only the depth stretches.
    shake = Math.max(0, shake - dt)
    const fov = FOV + (boost - 1) * 5 + kick * 5
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.position.set(
      ship.position.x * SWAY + (Math.random() - 0.5) * shake * 0.5,
      ship.position.y * SWAY + (Math.random() - 0.5) * shake * 0.5,
      bounds.h / Math.tan(THREE.MathUtils.degToRad(fov / 2)),
    )
    camera.rotation.z = THREE.MathUtils.clamp(-vel.x * 0.0012, -0.03, 0.03)
    const widen = Math.tan(THREE.MathUtils.degToRad(fov / 2)) / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    sky.position.set(camera.position.x, camera.position.y, camera.position.z - CAM_Z)
    sky.rotation.z = camera.rotation.z
    sky.scale.set(widen, widen, 1)
  }

  // ---- Size -------------------------------------------------------------------------------
  const fit = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    bounds.h = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z
    bounds.w = bounds.h * camera.aspect
    shipScale = w < 640 ? 0.42 : 0.6
    body.scale.setScalar(shipScale)
    shieldMesh.scale.setScalar(shipScale / 0.6)
  }
  fit()
  streaks.forEach(placeStreak)
  const ro = new ResizeObserver(fit)
  ro.observe(canvas)

  // ---- Loop -------------------------------------------------------------------------------
  let raf = 0
  let running = false
  let last = 0
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    step(dt)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }

  return {
    start() {
      if (running || disposed) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    stop() {
      running = false
      cancelAnimationFrame(raf)
    },
    setMode(next: GameMode) {
      if (next === mode) return
      mode = next
      firing = false
      ship.visible = next !== 'over'
      if (next === 'play') {
        score = 0
        lives = LIVES
        runTime = 0
        safe = 2 // a moment to find the ship before anything can hit it
        nextRing = 2.5
        zoneAt = 0
        zoneLeft = ZONE_TIME.field
        nextFormation = 7
        stepAt = 0
        kick = 0
        rapid = 0
        shield = false
        streak = 0
        mult = 1
        events.onMult(1)
        events.onScore(0)
        events.onLives(LIVES)
        events.onSound('start')
      }
    },
    /** Where the ship should go, in page coordinates. */
    pointTo(clientX: number, clientY: number) {
      const r = canvas.getBoundingClientRect()
      pointer.set(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1))
      // The camera leans after the ship, so aim a touch further out to land under the pointer.
      pointer.x *= bounds.w / (1 - SWAY)
      pointer.y *= bounds.h / (1 - SWAY)
    },
    setFiring(on: boolean) {
      firing = on && mode === 'play'
    },
    dispose() {
      disposed = true
      running = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose()
      })
      renderer.dispose()
    },
  }
}

export type Game = ReturnType<typeof createGame>
