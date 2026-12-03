import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { LIVES, endGame, setGameLives, setGameMode, setGameMult, setGameNote, setGameScore, useGame } from '@/lib/game'
import { playGameSound } from '@/lib/game-sound'
import { cn } from '@/lib/utils'
import { Button } from '../../ui/button'
import { EXPO, GUTTER } from '../option'
import type { Game } from './engine'

/**
 * The hero's background, which is also a game. Behind the text a small ship flies itself through
 * asteroids and rings. Clicking the background ("Take the wheel" on the cursor) hands the ship to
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
// The corners of a hexagon (point up), and the three two-sided strokes that make it: one per life.
const HEX = Array.from({ length: 7 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 3
  return [32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25] as const
})
const mix = (a: readonly [number, number], b: readonly [number, number], t: number) => `${(a[0] + (b[0] - a[0]) * t).toFixed(1)},${(a[1] + (b[1] - a[1]) * t).toFixed(1)}`
const HEX_PARTS = [0, 2, 4].map((i) => `${mix(HEX[i], HEX[i + 1], 0.16)} ${HEX[i + 1].join(',')} ${mix(HEX[i + 1], HEX[i + 2], 0.84)}`)

/** Lives left, as a small hexagon in three parts with the number inside. A part goes dark per life lost. */
function LivesGauge({ lives }: { lives: number }) {
  return (
    <div role="img" aria-label={`${lives} of ${LIVES} lives left`} className="flex w-16 flex-col items-center gap-1.5">
      <div className="relative size-16">
        <svg viewBox="0 0 64 64" className="size-full" fill="none" strokeWidth="4" strokeLinejoin="miter">
          {HEX_PARTS.map((points, i) => (
            <polyline key={i} points={points} className={cn('transition-[stroke] duration-500', i < lives ? 'stroke-fg' : 'stroke-fg/15')} />
          ))}
        </svg>
        <span className="absolute inset-0 grid place-items-center font-display text-[22px] leading-none text-fg tabular-nums">{lives}</span>
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-subtle">Lives</span>
    </div>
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
        let inView = true
        const sync = () => (inView && !document.hidden ? g.start() : g.stop())
        const io = new IntersectionObserver(([e]) => {
          inView = e.isIntersecting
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
    setGameMode('play')
  }

  return (
    <div
      ref={layer}
      onClick={takeOver}
      data-cursor={!ready ? undefined : mode === 'auto' ? 'view' : mode === 'play' ? 'hide' : undefined}
      data-cursor-label="Take the wheel"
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
              {touch && (
                <Button variant="outline" size="sm" className="pointer-events-auto" onClick={() => setGameMode('auto')}>
                  Exit
                </Button>
              )}
            </div>
            <div className="flex items-end justify-between">
              <span className="w-16" />
              {!touch && <p className="text-center font-mono text-[12px] uppercase tracking-[0.16em] text-subtle">Click to shoot · Right click or Esc to exit</p>}
              <LivesGauge lives={lives} />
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
