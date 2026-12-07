/**
 * The footer's rocket, drawn in the globe's own illustration style: flat colours shaded with round
 * halftone dots on a grid tilted 30° (the same threshold as the earth's `halftone()` in
 * illo-earth.ts), lit from the upper left, the dark side in navy like the planet's night side.
 * A cream retro rocket, salmon nose, band and fins, a porthole, and a flickering dotted flame.
 *
 * `drawRocket` paints one frame into a canvas (pointing right, the flame at the left); call it
 * every frame for the flame to flicker. The canvas is `ROCKET_W` × `ROCKET_H` CSS pixels.
 */

export const ROCKET_W = 150
export const ROCKET_H = 78
/** Where the rocket's middle sits in the canvas, in CSS px (the point that follows the path). */
export const ROCKET_PIVOT = { x: 86, y: ROCKET_H / 2 }

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

const CREAM = hex('#f3ead8')
const CREAM_SHADE = hex('#454a78')
const SALMON = hex('#ec7a62')
const SALMON_SHADE = hex('#6e3348')
const GLASS = hex('#a9d6f2')
const GLASS_SHADE = hex('#2c3d7a')
const RIM = hex('#c58f6a')
const METAL = hex('#a3a9bd')
const METAL_SHADE = hex('#3a3f63')
const FLAME_CORE = hex('#fbe6a0')
const FLAME_OUT = hex('#ef8a55')

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Point in triangle (a, b, c). */
function inTri(px: number, py: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  const s = (ax - cx) * (py - cy) - (ay - cy) * (px - cx)
  const t = (bx - ax) * (py - ay) - (by - ay) * (px - ax)
  if (s < 0 !== t < 0 && s !== 0 && t !== 0) return false
  const d = (cx - bx) * (py - by) - (cy - by) * (px - bx)
  return d === 0 || d < 0 === s + t <= 0
}

/** The body's half-width along it (u: 0 tail … 1 nose), in rocket lengths. */
function radius(u: number) {
  if (u < 0 || u > 1) return 0
  if (u > 0.6) return 0.15 * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)) // the rounded nose
  return 0.15 * (1 - 0.22 * smooth(0.14, 0, u)) // a slight taper to the tail
}

export function drawRocket(canvas: HTMLCanvasElement, time: number, zoom = 1) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = canvas.width
  const H = canvas.height
  const dpr = W / ROCKET_W
  // Drawn bigger (`zoom`, the canvas scaled up on screen by as much): the dots stay their size.
  const img = ctx.createImageData(W, H)
  const data = img.data
  const cell = (4 * dpr) / zoom // one dot's cell, like the earth's (a touch finer at this size)
  const L = 92 * dpr // the rocket's length, tail to nose
  const x0 = (ROCKET_PIVOT.x - 0.42 * 92) * dpr // the tail
  const cy = (ROCKET_H / 2) * dpr
  // The flame breathes: its length wobbles a little, fast.
  const flame = 0.34 + 0.06 * Math.sin(time * 23) + 0.035 * Math.sin(time * 37 + 1.3)

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - x0) / L
      const v = (y + 0.5 - cy) / L
      // The halftone threshold: round dots on a grid tilted 30°, fixed to the canvas.
      const gx = (0.866 * x - 0.5 * y) / cell
      const gy = (0.5 * x + 0.866 * y) / cell
      const fx = gx - Math.floor(gx) - 0.5
      const fy = gy - Math.floor(gy) - 0.5
      const thr = Math.min(0.98, Math.max(0.02, Math.PI * (fx * fx + fy * fy)))

      let col: RGB | null = null
      const r = radius(u)
      const winD = Math.hypot(u - 0.5, v + 0.005)
      if (r > 0 && Math.abs(v) < r) {
        // The body: a cylinder lit from the upper left.
        const s = v / r // -1 top … 1 bottom
        const nz = Math.sqrt(Math.max(0, 1 - s * s))
        const tone = smooth(-0.55, 0.55, -s * 0.85 + nz * 0.35 - 0.05 + (u > 0.6 ? -(u - 0.6) * 0.5 : 0))
        if (winD < 0.068) {
          // The porthole: a warm rim round blue glass, a highlight up-left.
          if (winD > 0.05) col = RIM
          else {
            const hl = smooth(0.05, 0, Math.hypot(u - 0.485, v + 0.02)) * 0.7 + 0.25
            col = hl > thr ? GLASS : GLASS_SHADE
          }
        } else {
          const salmon = u > 0.74 || (u > 0.22 && u < 0.28)
          col = tone > thr ? (salmon ? SALMON : CREAM) : salmon ? SALMON_SHADE : CREAM_SHADE
        }
      } else if (inTri(u, v, 0.3, -0.13, 0.02, -0.13, -0.07, -0.34) || inTri(u, v, 0.02, -0.13, -0.07, -0.34, -0.03, -0.13)) {
        // The top fin, catching the light.
        col = 0.72 > thr ? SALMON : SALMON_SHADE
      } else if (inTri(u, v, 0.3, 0.13, 0.02, 0.13, -0.07, 0.34) || inTri(u, v, 0.02, 0.13, -0.07, 0.34, -0.03, 0.13)) {
        // The bottom fin, in shade.
        col = 0.28 > thr ? SALMON : SALMON_SHADE
      } else if (u < 0.005 && u > -0.06 && Math.abs(v) < 0.075 + -u * 0.5) {
        // The nozzle.
        const tone = smooth(0.1, -0.1, v)
        col = tone > thr ? METAL : METAL_SHADE
      } else if (u < -0.06) {
        // The flame: a teardrop out of the nozzle, hot in the middle, thinning into dots.
        const back = (-0.06 - u) / flame // 0 at the nozzle … 1 at the tip
        const fr = 0.085 * Math.sqrt(Math.max(0, 1 - back)) * (1 + 0.25 * Math.sin(back * 3.2))
        if (back < 1 && Math.abs(v) < fr) {
          const tone = 1 - Math.abs(v) / fr * 0.75 - back * 0.85 + 0.12 * Math.sin(time * 31 + u * 60)
          if (tone > thr) col = FLAME_CORE
          else if (tone + 0.4 > thr) col = FLAME_OUT
        }
      }
      if (col) {
        const i = (y * W + x) * 4
        data[i] = col[0]
        data[i + 1] = col[1]
        data[i + 2] = col[2]
        data[i + 3] = 255
      }
    }
  }
  ctx.putImageData(img, 0, 0)
}
