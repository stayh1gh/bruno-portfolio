// A soft two-note "tick" when the mouse moves onto a link or button (after shaahid.in's hover
// sound). It is drawn live with Web Audio, no file: two short triangle-wave notes, the second a
// little higher, through a gentle low-pass so it never sounds sharp. Quiet by design.
// It follows the corner sound toggle, and, like the music, it can only start after the visitor's
// first click, tap or key press (browsers block audio before that).
import { soundEnabled, soundVolume } from './sound-pref'

const TARGETS = 'a[href], button, [role="button"]'
const VOLUME = 0.53 // at full slider (about 0.32 at the default level)
const GAP_MS = 70 // ignore hovers closer together than this, so sweeping over a row stays calm

let ctx: AudioContext | null = null
let lastAt = 0

function note(c: AudioContext, out: AudioNode, at: number, from: number, to: number, peak: number) {
  const osc = c.createOscillator()
  const amp = c.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + 0.04) // a tiny downward bend: softer
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(peak, at + 0.003)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
  osc.connect(amp)
  amp.connect(out)
  osc.start(at)
  osc.stop(at + 0.14)
}

export function playHoverTick() {
  if (!ctx || ctx.state !== 'running' || !soundEnabled() || !soundVolume() || document.hidden) return
  const now = performance.now()
  if (now - lastAt < GAP_MS) return
  lastAt = now
  const t = ctx.currentTime
  const master = ctx.createGain()
  master.gain.value = VOLUME * soundVolume()
  const soften = ctx.createBiquadFilter()
  soften.type = 'lowpass'
  soften.frequency.value = 2200
  soften.Q.value = 0.4
  soften.connect(master)
  master.connect(ctx.destination)
  // Two notes a fourth apart (E6 then A6, bent down a touch), the second a little quieter.
  note(ctx, soften, t, 1318, 1250, 0.14)
  note(ctx, soften, t + 0.048, 1760, 1680, 0.1)
}

/** Wire it up once: unlock on the first gesture, then tick on mouse-over of anything clickable. */
export function setupHoverSound() {
  const unlock = () => {
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume()
    } catch {
      /* no Web Audio */
    }
  }
  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const el = (e.target as Element | null)?.closest?.(TARGETS)
    if (!el) return
    // Only when the pointer comes onto the element, not when it moves between its children.
    const from = e.relatedTarget as Node | null
    if (from && el.contains(from)) return
    playHoverTick()
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  document.addEventListener('pointerover', onOver, { passive: true })
  return () => {
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    document.removeEventListener('pointerover', onOver)
  }
}
