// The visitor's sound choices, remembered across visits: on/off (the corner button) and a volume
// level from 0 to 1 (its slider). Background music (music.ts) and the hover tick (hover-sound.ts)
// follow both.

let enabled = readPref()
const listeners = new Set<(on: boolean) => void>()

function readPref() {
  try {
    return localStorage.getItem('sound') !== 'off'
  } catch {
    return true
  }
}

export function soundEnabled() {
  return enabled
}

export function setSoundEnabled(on: boolean) {
  enabled = on
  try {
    localStorage.setItem('sound', on ? 'on' : 'off')
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l(on))
}

export function onSoundChange(fn: (on: boolean) => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

const DEFAULT_VOLUME = 0.15
let volume = readVolume()
const volumeListeners = new Set<(v: number) => void>()

function readVolume() {
  try {
    const v = Number(localStorage.getItem('sound-volume'))
    return localStorage.getItem('sound-volume') !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_VOLUME
  } catch {
    return DEFAULT_VOLUME
  }
}

export function soundVolume() {
  return volume
}

export function setSoundVolume(v: number) {
  volume = Math.min(1, Math.max(0, v))
  try {
    localStorage.setItem('sound-volume', String(volume))
  } catch {
    /* storage blocked */
  }
  volumeListeners.forEach((l) => l(volume))
}

export function onVolumeChange(fn: (v: number) => void) {
  volumeListeners.add(fn)
  return () => {
    volumeListeners.delete(fn)
  }
}
