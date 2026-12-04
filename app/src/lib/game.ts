// The hero's space game (components/f/game). Three states:
// - 'auto': the ship flies itself behind the hero text (the page's normal state)
// - 'play': the visitor has taken the wheel; the hero text and nav fade away (index.css, .game-fade)
// - 'over': out of lives, the score card is up
// The state lives here so the hero, the nav and the game all read the same thing.
import { useSyncExternalStore } from 'react'
import { pauseSmoothScroll, scrollToTop } from './smooth-scroll'

export type GameMode = 'auto' | 'play' | 'over'
export type GameState = { mode: GameMode; score: number; lives: number; best: number; mult: number; note: { text: string; id: number } | null }

export const LIVES = 3
const BEST_KEY = 'hero-game-best'

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

let state: GameState = { mode: 'auto', score: 0, lives: LIVES, best: readBest(), mult: 1, note: null }
const subs = new Set<() => void>()

function set(next: Partial<GameState>) {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}

export function useGame() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
    () => state,
  )
}

export function setGameMode(mode: GameMode) {
  if (mode === state.mode) return
  const html = document.documentElement
  if (mode === 'auto') delete html.dataset.game
  else html.dataset.game = mode
  if (mode === 'play') {
    // The game takes the whole first screen, so go back to it and hold the page still.
    if (state.mode === 'auto') scrollToTop()
    pauseSmoothScroll(true)
    set({ mode, score: 0, lives: LIVES, mult: 1, note: null })
  } else {
    if (mode === 'auto') pauseSmoothScroll(false)
    set({ mode })
  }
}

export function setGameScore(score: number) {
  set({ score })
}

export function setGameLives(lives: number) {
  set({ lives })
}

/** The score multiplier (gates flown through in a row). */
export function setGameMult(mult: number) {
  set({ mult })
}

let noteId = 0
/** A short line the HUD shows for a moment: a new zone, a pickup. */
export function setGameNote(text: string) {
  set({ note: { text, id: ++noteId } })
}

/** Out of lives: keep the best score for next time. */
export function endGame(score: number) {
  const best = Math.max(state.best, score)
  if (best !== state.best) {
    try {
      localStorage.setItem(BEST_KEY, String(best))
    } catch {
      // private window: the best score just isn't kept
    }
  }
  set({ score, best })
  setGameMode('over')
}
