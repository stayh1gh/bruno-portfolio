// Sounds for the hero game (components/f/game), drawn live with Web Audio like the hover tick:
// no files. They only play while the visitor is flying (the autopilot is silent), and they follow
// the corner sound toggle and its volume.
import { soundEnabled, soundVolume } from './sound-pref'

export type GameSound = 'start' | 'laser' | 'boom' | 'ring' | 'hit' | 'over' | 'step' | 'pickup' | 'power' | 'shield'

const VOLUME = 0.5 // at full slider

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null // no Web Audio
  }
}

/** One second of white noise, made once: the body of explosions and hits. */
function noiseBuffer(c: AudioContext) {
  if (noise) return noise
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

function tone(c: AudioContext, out: AudioNode, type: OscillatorType, at: number, from: number, to: number, peak: number, len: number) {
  const osc = c.createOscillator()
  const amp = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + len)
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(peak, at + 0.005)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + len)
  osc.connect(amp)
  amp.connect(out)
  osc.start(at)
  osc.stop(at + len + 0.02)
}

function burst(c: AudioContext, out: AudioNode, at: number, cutoffFrom: number, cutoffTo: number, peak: number, len: number) {
  const src = c.createBufferSource()
  src.buffer = noiseBuffer(c)
  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(cutoffFrom, at)
  filter.frequency.exponentialRampToValueAtTime(cutoffTo, at + len)
  const amp = c.createGain()
  amp.gain.setValueAtTime(peak, at)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + len)
  src.connect(filter)
  filter.connect(amp)
  amp.connect(out)
  src.start(at, Math.random() * 0.5, len + 0.05)
}

/** `level` is how many gates in a row came before this one (for 'ring'): each starts a step higher. */
export function playGameSound(name: GameSound, level = 0) {
  if (!soundEnabled() || !soundVolume() || document.hidden) return
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const out = c.createGain()
  out.gain.value = VOLUME * soundVolume()
  out.connect(c.destination)

  if (name === 'laser') {
    // A short falling chirp, quiet: it repeats a lot.
    tone(c, out, 'square', t, 1500, 380, 0.045, 0.09)
    tone(c, out, 'triangle', t, 2400, 600, 0.05, 0.07)
  } else if (name === 'boom') {
    burst(c, out, t, 2600, 180, 0.3, 0.32)
    tone(c, out, 'sine', t, 150, 45, 0.25, 0.28)
  } else if (name === 'ring') {
    // A rising pair of notes; each gate in a row starts a step higher.
    const base = 523.25 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, level))] / 12)
    tone(c, out, 'triangle', t, base, base, 0.2, 0.35)
    tone(c, out, 'triangle', t + 0.09, base * 1.5, base * 1.5, 0.2, 0.5)
    tone(c, out, 'sine', t + 0.09, base * 3, base * 3, 0.06, 0.6)
  } else if (name === 'hit') {
    burst(c, out, t, 900, 90, 0.5, 0.5)
    tone(c, out, 'sawtooth', t, 220, 50, 0.22, 0.45)
  } else if (name === 'over') {
    burst(c, out, t, 1400, 60, 0.5, 1.1)
    ;[392, 311, 233, 155].forEach((f, i) => tone(c, out, 'triangle', t + 0.15 + i * 0.16, f, f * 0.97, 0.2, 0.4))
  } else if (name === 'start') {
    // Taking the wheel: a quick sweep up.
    tone(c, out, 'triangle', t, 220, 880, 0.18, 0.35)
    tone(c, out, 'sine', t + 0.12, 660, 1320, 0.1, 0.4)
  } else if (name === 'step') {
    // A speed step: a whoosh and a low rising hum.
    burst(c, out, t, 300, 3200, 0.14, 0.6)
    tone(c, out, 'sine', t, 110, 260, 0.2, 0.6)
  } else if (name === 'pickup') {
    tone(c, out, 'triangle', t, 1318, 1318, 0.14, 0.12)
    tone(c, out, 'triangle', t + 0.06, 1976, 1976, 0.14, 0.2)
  } else if (name === 'power') {
    ;[659, 880, 1318].forEach((f, i) => tone(c, out, 'triangle', t + i * 0.07, f, f, 0.16, 0.3))
  } else if (name === 'shield') {
    // The shield breaking: glassy, falling.
    burst(c, out, t, 5000, 600, 0.25, 0.3)
    tone(c, out, 'triangle', t, 1760, 440, 0.16, 0.35)
  }
}
