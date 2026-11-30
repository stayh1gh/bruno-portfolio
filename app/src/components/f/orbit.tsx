import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { FEATURED } from '@/data'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { ArrowSwap } from '../fx/arrow-swap'
import { CardMedia } from '../work'
import { EXPO } from './option'

const pad = (n: number) => String(n).padStart(2, '0')

/** One full turn of the ring, in seconds. */
const TURN_S = 70

/**
 * F1's projects: the six of them circle slowly on a tilted ring, like bodies in orbit (after the
 * "work section" experiment on shaahid.in). Whatever is nearest the viewer is big and sharp; the
 * far side of the ring is small and dim. The project in front is named underneath.
 *
 * - The ring eases to a stop while the pointer is over a project, and that project is the one
 *   named. Dragging sideways spins the ring by hand.
 * - Every project is a real link (or says its case study is coming).
 * - With reduced motion the ring does not turn on its own; dragging and hovering still work.
 */
export function Orbit() {
  const reduce = !!useReducedMotion()
  const stage = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLLIElement | null)[]>([])
  const hovered = useRef<number | null>(null)
  const drag = useRef<{ x: number; moved: number } | null>(null)
  const spin = useRef(0) // radians added by hand
  const [active, setActive] = useState(0)
  const n = FEATURED.length

  useEffect(() => {
    const el = stage.current
    if (!el) return
    let raf = 0
    let running = false
    let last = performance.now()
    let angle = Math.PI / 2 // project 0 starts in front
    let speed = 1
    let shown = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const want = reduce || hovered.current !== null || drag.current ? 0 : 1
      speed += (want - speed) * (1 - Math.pow(0.02, dt))
      angle -= ((Math.PI * 2) / TURN_S) * speed * dt
      // Hand spin is eased in, so a drag feels like pushing something with weight.
      const push = spin.current * (1 - Math.pow(0.001, dt))
      spin.current -= push
      angle += push

      const w = el.clientWidth
      const h = el.clientHeight
      const wide = w >= 1024
      const rx = wide ? Math.min(w * 0.36, 560) : w * 0.34
      const ry = wide ? rx * 0.26 : rx * 0.6
      let front = 0
      let frontDepth = -2
      for (let i = 0; i < n; i++) {
        const c = cards.current[i]
        if (!c) continue
        const a = angle + (i / n) * Math.PI * 2
        const depth = Math.sin(a) // 1 nearest, -1 farthest
        const near = (depth + 1) / 2
        const x = Math.cos(a) * rx
        const y = depth * ry + x * (wide ? -0.1 : 0) // the ring is slightly tipped
        const scale = 0.5 + 0.5 * near
        c.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`
        c.style.zIndex = String(Math.round(near * 100))
        c.style.opacity = (0.35 + 0.65 * near).toFixed(3)
        c.style.filter = `blur(${((1 - near) * 2.2).toFixed(2)}px) brightness(${(0.6 + 0.4 * near).toFixed(3)})`
        if (depth > frontDepth) {
          frontDepth = depth
          front = i
        }
      }
      void h
      const name = hovered.current ?? front
      if (name !== shown) {
        shown = name
        setActive(name)
      }
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    let seen = false
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen && !document.hidden) start()
      else stop()
    })
    io.observe(el)
    const onVis = () => (document.hidden || !seen ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [n, reduce])

  const project = FEATURED[active]

  return (
    <div>
      <div
        ref={stage}
        className="relative h-[min(60svh,34rem)] min-h-[21rem] touch-pan-y select-none overflow-x-clip"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, moved: 0 }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const dx = e.clientX - d.x
          d.x = e.clientX
          d.moved += Math.abs(dx)
          spin.current -= dx * 0.004
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => {
          drag.current = null
          hovered.current = null
        }}
        // A drag that ends on a project must not open it.
        onClickCapture={(e) => {
          if (drag.current && drag.current.moved > 6) e.preventDefault()
        }}
      >
        <ul className="absolute left-1/2 top-1/2">
          {FEATURED.map((p, i) => {
            const Wrapper = p.href ? 'a' : 'div'
            return (
              <li
                key={p.slug}
                ref={(el) => {
                  cards.current[i] = el
                }}
                className="absolute left-0 top-0 aspect-[16/10] w-[46vw] max-w-[19rem] will-change-transform lg:w-[25vw] lg:max-w-[24rem]"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') hovered.current = i
                }}
                onPointerLeave={() => (hovered.current = null)}
              >
                <Wrapper
                  {...(p.href ? { href: p.href, draggable: false } : {})}
                  aria-label={`${p.client}: ${p.line}`}
                  data-cursor="view"
                  data-cursor-label={p.href ? 'View' : 'Soon'}
                  onFocus={() => (hovered.current = i)}
                  onBlur={() => (hovered.current = null)}
                  className="group/card block size-full overflow-hidden rounded-[10px] bg-card outline-none ring-1 ring-line focus-visible:ring-2 focus-visible:ring-accent-2"
                >
                  <CardMedia media={p.media} label={p.client} active />
                </Wrapper>
              </li>
            )
          })}
        </ul>
      </div>

      {/* The project in front (or under the pointer). */}
      <div className="mx-auto mt-4 flex min-h-[10.5rem] max-w-[38rem] flex-col items-center px-5 text-center md:mt-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={project.slug}
            initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
            transition={{ duration: 0.4, ease: EXPO }}
            className="flex flex-col items-center"
          >
            <p className="text-[14px] tabular-nums text-subtle">
              {pad(active + 1)} / {pad(n)} · {project.client}
            </p>
            <h3 className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2.4rem)] font-medium leading-[1.12] tracking-[-0.025em] text-fg [text-wrap:balance]">{project.line}</h3>
            {project.href ? (
              <Button asChild variant="outline" size="sm" className="mt-5">
                <a href={project.href}>
                  <TextRoll>View project</TextRoll>
                  <ArrowSwap />
                </a>
              </Button>
            ) : (
              <p className="mt-5 flex h-8 items-center text-[14px] text-subtle">Case study coming soon</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
