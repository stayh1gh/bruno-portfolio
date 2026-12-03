// The site's music: two tracks that crossfade. Both are CC0 (free to use, no credit needed) from
// opengameart.org, so they can be committed and deployed:
// - 'calm', for the page: "I Want to Go Home" by Eldritch Grim, after Rafael Krux's "Nostalgic
//   Piano" (public/audio/page.mp3).
// - 'drive', while the visitor is flying the hero game (components/f/game): "Space Battle" by
//   MintoDog (public/audio/game.mp3), kept low so it sits under the game's sounds.
// Browsers only allow audio after a click, tap or key press, so it starts on the first one. It
// follows the corner sound toggle and its volume.
import { onSoundChange, onVolumeChange, soundEnabled, soundVolume } from './sound-pref'

export type MusicMood = 'calm' | 'drive'

const TRACKS: Record<MusicMood, { src: string; volume: number }> = {
  calm: { src: '/audio/page.mp3', volume: 0.22 }, // volumes are at full slider
  drive: { src: '/audio/game.mp3', volume: 0.14 },
}
const FADE = 1.6 // seconds between moods

const players: Partial<Record<MusicMood, HTMLAudioElement>> = {}
const fades: Partial<Record<MusicMood, number>> = {}
let mood: MusicMood = 'calm'
let started = false

/** Fade one track to a level. At 0 it pauses; the game track also goes back to its start. */
function fadeTo(which: MusicMood, to: number, over: number) {
  cancelAnimationFrame(fades[which] ?? 0)
  if (!players[which] && to > 0) {
    const a = new Audio(TRACKS[which].src)
    a.loop = true
    a.volume = 0
    players[which] = a
  }
  const a = players[which]
  if (!a) return
  if (to > 0) void a.play().catch(() => {})
  const from = a.volume
  const t0 = performance.now()
  const tick = (now: number) => {
    const k = over <= 0 ? 1 : Math.min(1, (now - t0) / (over * 1000))
    a.volume = Math.min(1, Math.max(0, from + (to - from) * k))
    if (k < 1) fades[which] = requestAnimationFrame(tick)
    else if (to === 0) {
      a.pause()
      if (which === 'drive') a.currentTime = 0
    }
  }
  fades[which] = requestAnimationFrame(tick)
}

/** Bring each track to where it should be now. */
function sync(over: number) {
  if (!started) return
  const on = soundEnabled() && !document.hidden
  for (const which of ['calm', 'drive'] as const) fadeTo(which, on && which === mood ? TRACKS[which].volume * soundVolume() : 0, over)
}

/** Call from a user gesture: the music starts, in whichever mood is set. */
export function startGameMusic() {
  if (started) return
  started = true
  onSoundChange(() => sync(0.6))
  onVolumeChange(() => sync(0.05))
  document.addEventListener('visibilitychange', () => sync(0.6))
  sync(2.5)
}

/** 'drive' while the visitor is flying the hero game, 'calm' otherwise. */
export function setMusicMood(next: MusicMood) {
  if (mood === next) return
  mood = next
  sync(FADE)
}
