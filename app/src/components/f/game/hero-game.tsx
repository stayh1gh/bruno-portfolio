import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { LIVES, endGame, setGameLives, setGameMode, setGameMult, setGameNote, setGameScore, useGame } from '@/lib/game'
import { setMusicMood } from '@/lib/game-music'
import { playGameSound } from '@/lib/game-sound'
import { cn } from '@/lib/utils'
import { Button } from '../../ui/button'
import { EXPO, GUTTER } from '../option'
import type { Game } from './engine'

/**
 * The hero's background, which is also a game. Behind the text a small ship flies itself through
 * asteroids and rings. Clicking the background ("Click to take over" on the cursor) hands the ship to
 * the visitor: the hero text and the nav fade away, the ship follows the mouse and the left button
 * shoots. A right click or Esc gives the page back; so does losing, after the score has shown
 * for a moment.
 *
 * Touch screens have no hover or right click, so a "Tap to take over" line comes and goes in the
 * middle of the screen; while playing the ship follows the finger, shoots by itself, and an Exit
 * button sits in the corner.
 *
 * The three.js part (engine.ts) is loaded on its own after the page, and only runs while the
 * hero is on screen. Reduced motion: no game at all, the hero is just the text.
 */
// A heart on a 7 × 6 pixel grid.
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
const HEART_PIXELS = HEART.flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [[x, y] as const] : [])))

/** Lives left, as three pixel hearts. A lost one goes dark. */
function Lives({ lives }: { lives: number }) {
  return (
    <ul aria-label={`${lives} of ${LIVES} lives left`} className="flex gap-2">
      {Array.from({ length: LIVES }, (_, i) => (
        <li key={i}>
          <svg viewBox="0 0 7 6" shapeRendering="crispEdges" className={cn('h-[18px] w-[21px] transition-[fill] duration-300', i < lives ? 'fill-fg' : 'fill-fg/15')}>
            {HEART_PIXELS.map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
            ))}
          </svg>
        </li>
      ))}
    </ul>
  )
}

/** A key on the keyboard. */
function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="grid h-6 min-w-6 place-items-center rounded-md bg-fg/10 px-1.5 font-mono text-[11px] leading-none text-fg/80">{children}</kbd>
}

/** The controls, in the top right corner (mouse and trackpad only): move to steer, click to shoot, Esc stops, P pauses and resumes. */
function Controls({ paused }: { paused: boolean }) {
  const icon = 'size-4 text-fg/70'
  const word = 'font-mono text-[11px] leading-none text-fg/70'
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <ul className="flex items-center gap-5">
      <li className="flex items-center gap-2.5" aria-label="Move the mouse to steer">
        <Key>
          <svg viewBox="0 0 16 16" {...line} className="size-3.5">
            <path d="M8 1.333A4.667 4.667 0 0 1 12.667 6v4a4.667 4.667 0 0 1-9.334 0V6A4.667 4.667 0 0 1 8 1.333Z" />
            <path d="M8 4v2.667" />
          </svg>
        </Key>
        <span className={word}>move</span>
      </li>
      <li className="flex items-center gap-2.5" aria-label="Left click to shoot">
        <Key>
          <svg viewBox="0 0 16 16" {...line} className="size-3.5">
            <path d="M8 4.879v1.788" />
            <path d="M3.333 6.667V10a4.667 4.667 0 0 0 9.334 0V6c0-2.351-1.739-4.343-4-4.667" />
            <path d="M6 2.667a1.333 1.333 0 1 1-2.667 0 1.333 1.333 0 0 1 2.667 0Z" fill="currentColor" />
          </svg>
        </Key>
        <span className={word}>shoot</span>
      </li>
      <li className="flex items-center gap-2.5" aria-label="Esc to exit">
        <Key>esc</Key>
        <svg viewBox="0 0 16 16" {...line} className={icon}>
          <rect x="3" y="3" width="10" height="10" rx="1.5" />
        </svg>
      </li>
      <li className="flex items-center gap-2.5" aria-label={paused ? 'P to resume' : 'P to pause'}>
        <Key>P</Key>
        <svg viewBox="0 0 16 16" {...line} className={icon}>
          {paused ? <path d="M4.5 3.2v9.6a.5.5 0 0 0 .76.43l7.7-4.8a.5.5 0 0 0 0-.86l-7.7-4.8a.5.5 0 0 0-.76.43Z" /> : <path d="M5.5 3v10M10.5 3v10" />}
        </svg>
      </li>
    </ul>
  )
}

export function HeroGame({ go }: { go: boolean }) {
  const reduce = useReducedMotion()
  const { mode, score, lives, best, mult, note } = useGame()
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const game = useRef<Game | null>(null)
  const [ready, setReady] = useState(false)
  const [touch, setTouch] = useState(false)
  const [held, setPaused] = useState(false)
  const paused = held && mode === 'play'
  const pausedRef = useRef(false)
  const inViewRef = useRef(true)

  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse)')
    const on = () => setTouch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // Build the scene once the page has made its entrance; run it only while the hero is in view.
  useEffect(() => {
    if (reduce || !go || !canvas.current || !layer.current) return
    let dead = false
    let stopWatching = () => {}
    import('./engine')
      .then(({ createGame }) => {
        if (dead || !canvas.current || !layer.current) return
        let g: Game
        try {
          g = createGame(canvas.current, { onScore: setGameScore, onLives: setGameLives, onOver: endGame, onSound: playGameSound, onMult: setGameMult, onNote: setGameNote })
        } catch {
          return // no WebGL: the hero is just the text
        }
        game.current = g
        const sync = () => (inViewRef.current && !document.hidden && !pausedRef.current ? g.start() : g.stop())
        const io = new IntersectionObserver(([e]) => {
          inViewRef.current = e.isIntersecting
          sync()
        })
        io.observe(layer.current)
        document.addEventListener('visibilitychange', sync)
        stopWatching = () => {
          io.disconnect()
          document.removeEventListener('visibilitychange', sync)
        }
        sync()
        setReady(true)
      })
      .catch(() => {})
    return () => {
      dead = true
      stopWatching()
      game.current?.dispose()
      game.current = null
      setGameMode('auto')
    }
  }, [reduce, go])

  useEffect(() => {
    game.current?.setMode(mode)
  }, [mode, ready])

  // P holds the game still while playing; leaving the game lets it run again.
  useEffect(() => {
    pausedRef.current = paused
    const g = game.current
    if (!g) return
    if (paused) {
      g.setFiring(false)
      g.stop()
    } else if (inViewRef.current && !document.hidden) g.start()
  }, [paused])

  // Music plays only while someone is flying (not while paused); the page itself is silent.
  useEffect(() => {
    setMusicMood(mode === 'play' && !paused ? 'drive' : 'calm')
    return () => setMusicMood('calm')
  }, [mode, paused])

  // While playing: the pointer steers, the left button shoots, right click or Esc leaves.
  useEffect(() => {
    if (mode === 'auto') return
    const exit = () => setGameMode('auto')
    const onMenu = (e: MouseEvent) => {
      e.preventDefault()
      exit()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit()
      else if (mode === 'play' && !e.repeat && e.key.toLowerCase() === 'p') setPaused((v) => !v)
    }
    window.addEventListener('contextmenu', onMenu)
    window.addEventListener('keydown', onKey)
    if (mode !== 'play') {
      return () => {
        window.removeEventListener('contextmenu', onMenu)
        window.removeEventListener('keydown', onKey)
      }
    }
    const g = game.current
    const steer = (e: PointerEvent) => {
      // On a touch screen the ship sits a little above the finger, so it stays visible.
      g?.pointTo(e.clientX, e.pointerType === 'mouse' ? e.clientY : e.clientY - 70)
    }
    const down = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('button')) return
      steer(e)
      if (e.pointerType !== 'mouse' || e.button === 0) g?.setFiring(true)
    }
    const up = () => g?.setFiring(false)
    window.addEventListener('pointermove', steer, { passive: true })
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      up()
      window.removeEventListener('contextmenu', onMenu)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointermove', steer)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
    }
  }, [mode])

  // Out of lives: the score shows for a moment, then the site comes back by itself.
  useEffect(() => {
    if (mode !== 'over') return
    const t = window.setTimeout(() => setGameMode('auto'), 2800)
    return () => window.clearTimeout(t)
  }, [mode])

  if (reduce) return null

  const takeOver = (e: React.MouseEvent) => {
    if (!ready || mode !== 'auto') return
    game.current?.pointTo(e.clientX, e.clientY)
    setPaused(false)
    setGameMode('play')
  }

  return (
    <div
      ref={layer}
      onClick={takeOver}
      data-cursor={!ready ? undefined : mode === 'auto' ? 'view' : mode === 'play' ? 'hide' : undefined}
      data-cursor-label="Click to take over"
      className={cn('absolute inset-0 overflow-hidden select-none', mode === 'play' && 'touch-none')}
    >
      <canvas
        ref={canvas}
        aria-hidden
        className={cn('pointer-events-none absolute inset-0 size-full transition-opacity duration-[1600ms]', ready ? 'opacity-100' : 'opacity-0')}
      />

      {/* Touch screens: the invitation comes and goes in the middle of the screen. */}
      {touch && ready && mode === 'auto' && (
        <p aria-hidden className="tap-hint pointer-events-none absolute inset-x-0 top-[38%] text-center font-mono text-[13px] uppercase tracking-[0.18em] text-fg">
          Tap to take over
        </p>
      )}

      <AnimatePresence>
        {mode === 'play' && (
          <motion.div
            key="hud"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.6, delay: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className={cn('pointer-events-none absolute inset-0 flex flex-col justify-between py-6 md:py-8', GUTTER)}
          >
            <div className="flex items-start justify-between">
              <p className="flex items-baseline gap-3 font-display text-[40px] leading-none tracking-[-0.03em] text-fg tabular-nums md:text-[56px]" aria-live="off">
                {score}
                {/* Gates flown through in a row multiply everything scored. */}
                {mult > 1 && (
                  <span key={mult} className="game-pop font-display text-[24px] tracking-[-0.02em] text-fg md:text-[32px]">
                    ×{mult}
                  </span>
                )}
              </p>
              {/* A new zone or a pickup, named for a moment. */}
              {note && (
                <p key={note.id} className="game-note absolute inset-x-0 top-7 text-center font-mono text-[12px] uppercase tracking-[0.2em] text-fg md:top-9">
                  {note.text}
                </p>
              )}
              {touch ? (
                <Button variant="outline" size="sm" className="pointer-events-auto" onClick={() => setGameMode('auto')}>
                  Exit
                </Button>
              ) : (
                <Controls paused={paused} />
              )}
            </div>
            {paused && (
              <p className="absolute inset-0 grid place-items-center font-display text-[40px] tracking-[-0.03em] text-fg md:text-[56px]">Paused</p>
            )}
            <div className="flex w-fit flex-col items-center gap-4 self-end">
              {/* Ship parts to collect and fit: not built yet. */}
              <button
                type="button"
                aria-disabled
                className="group pointer-events-auto grid cursor-none place-items-center rounded-full border border-line bg-bg/40 px-4 py-2 font-sans text-[13px] leading-none text-muted backdrop-blur-md"
              >
                {/* On hover the label gives way to "Coming soon". */}
                <span className="col-start-1 row-start-1 transition-[opacity,translate] duration-300 group-hover:-translate-y-1 group-hover:opacity-0">Customize</span>
                <span aria-hidden className="col-start-1 row-start-1 translate-y-1 whitespace-nowrap text-fg opacity-0 transition-[opacity,translate] duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                  Soon
                </span>
              </button>
              <Lives lives={lives} />
            </div>
          </motion.div>
        )}

        {mode === 'over' && (
          <motion.div
            key="over"
            initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, delay: 0.2, ease: EXPO } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="pointer-events-none absolute inset-0 grid place-items-center"
          >
            <div className="flex flex-col items-center text-center">
              <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-subtle">Game over</p>
              <p className="mt-3 font-display text-[88px] leading-none tracking-[-0.04em] text-fg tabular-nums md:text-[128px]">{score}</p>
              <p className="mt-3 text-[15px] text-muted">{score > 0 && score >= best ? 'New best score' : `Best ${best}`}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
