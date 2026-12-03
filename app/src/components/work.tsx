import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { FEATURED, type Media, type Project } from '@/data'
import { cn } from '@/lib/utils'
import { ChompVisual } from './chomp-visual'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * How fast the row drifts, in card widths per second (so it feels the same on any screen).
 * Drift is off for now (Bruno, 3 Dec 2026): the row stays still and moves only when dragged.
 * Set it back to 0.022 to bring the drift back.
 */
const SPEED = 0
const CARD = 'aspect-[16/10] w-[84vw] max-w-[34rem] sm:w-[62vw] sm:max-w-none lg:w-[48vw] lg:max-w-[62rem]'
const GAP = 36

/**
 * Featured work as a simple carousel: one row of project images, edge to edge and aligned, drifting
 * slowly to the left without stopping. Images only for now (Bruno is designing the card).
 *
 * There is one copy of each project: a card that has left on the left is moved to the end of the
 * row while it is out of sight, so the row never runs out and nothing repeats on screen.
 * The row slows to a stop while the pointer is over it, and picks up again when it leaves.
 * Hovering a project shows "View project". With reduced motion the row does not move: it becomes
 * a plain row you scroll sideways.
 */
export function Work() {
  const reduce = !!useReducedMotion()
  return (
    <section id="work" aria-label="Featured work" className="relative w-full scroll-mt-16 pb-24 pt-24 md:pb-40 md:pt-40">
      <div className="flex justify-center px-5">
        <motion.h2
          initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative text-[44px] font-medium leading-none tracking-[-0.04em] text-white md:text-[72px]"
        >
          Featured Work
          <sup className="absolute -right-9 top-0 font-mono text-[11px] font-normal tracking-normal text-muted">({pad(FEATURED.length)})</sup>
        </motion.h2>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
        className="mt-12 md:mt-20"
      >
        {reduce ? (
          <ul className="flex gap-9 overflow-x-auto px-5 py-8 md:px-8">
            {FEATURED.map((p) => (
              <li key={p.slug} className={cn(CARD, 'shrink-0')}>
                <ProjectImage project={p} />
              </li>
            ))}
          </ul>
        ) : (
          <Drift />
        )}
      </motion.div>
    </section>
  )
}

/** The moving row. Each card is placed by hand every frame; the row drifts to its end (the last card) and stops. */
export function Drift({
  cardClass = CARD,
  gap = GAP,
  inset = GAP,
  render = (p) => <ProjectImage project={p} />,
  active = true,
}: {
  /** Size classes for each card. */
  cardClass?: string
  /** Space between cards, px. */
  gap?: number
  /** Where the first visible card starts, px from the left edge. */
  inset?: number
  render?: (p: Project, i: number) => React.ReactNode
  /** Hold the row still until this turns true (it still lays the cards out). */
  active?: boolean
} = {}) {
  const rowRef = useRef<HTMLUListElement>(null)
  const activeRef = useRef(active)
  const kick = useRef<() => void>(() => {})
  const cardRefs = useRef<(HTMLLIElement | null)[]>([])
  const hover = useRef(false)

  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const n = FEATURED.length
    let step = 0 // one card plus the gap
    let width = 0 // the row's visible width
    const measure = () => {
      step = (cardRefs.current[0]?.offsetWidth ?? 0) + gap
      width = row.clientWidth
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(row)

    // The row has an end: it scrolls from the first card (at `inset`) until the last card sits
    // `inset` from the right edge, and no further.
    const maxOffset = () => Math.max(0, inset * 2 + n * step - gap - width)

    let raf = 0
    let running = false
    let last = performance.now()
    let offset = 0 // px scrolled
    let speed = SPEED // drift, in card steps per second
    let fling = 0 // extra speed left over from a drag, in steps per second; fades out
    const place = () => {
      for (let i = 0; i < n; i++) {
        const el = cardRefs.current[i]
        if (el) el.style.transform = `translate3d(${i * step + inset - offset}px, 0, 0)`
      }
    }
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!drag.on) {
        const max = maxOffset()
        // Drift toward the end and come to rest there; ease to a stop under the pointer too.
        speed += ((hover.current || offset >= max - 1 ? 0 : SPEED) - speed) * (1 - Math.pow(0.02, dt))
        fling *= Math.pow(0.08, dt)
        offset += (speed + fling) * step * dt
        // Thrown past either end: glide back inside.
        const back = Math.pow(0.0005, dt)
        if (offset > max) offset = max + (offset - max) * back
        if (offset < 0) offset *= back
      }
      place()
      raf = requestAnimationFrame(frame)
    }

    // Drag (mouse or touch) to move the row by hand; let go and it keeps gliding the way it was
    // thrown, slowing back to its drift. A real drag cancels the click on the card under it.
    const drag = { on: false, id: -1, x: 0, moved: 0, v: 0, t: 0 }
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !step) return
      drag.on = true
      drag.id = e.pointerId
      drag.x = e.clientX
      drag.moved = 0
      drag.v = 0
      drag.t = e.timeStamp
      fling = 0
      speed = 0
    }
    const onMove = (e: PointerEvent) => {
      if (!drag.on || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      drag.x = e.clientX
      drag.moved += Math.abs(dx)
      if (drag.moved > 6 && !row.hasPointerCapture(e.pointerId)) {
        row.setPointerCapture(e.pointerId)
        row.dataset.dragging = ''
      }
      // Past either end the row resists, like pulling against a band.
      offset -= offset < 0 || offset > maxOffset() ? dx * 0.35 : dx
      const dt = Math.max(1, e.timeStamp - drag.t) / 1000
      drag.t = e.timeStamp
      // Smoothed release speed, in steps per second (moving right = going back).
      drag.v = drag.v * 0.6 + (-dx / step / dt) * 0.4
      if (!running) place()
    }
    const onUp = (e: PointerEvent) => {
      if (!drag.on || e.pointerId !== drag.id) return
      drag.on = false
      // A pause before letting go means no throw.
      const still = e.timeStamp - drag.t > 90
      fling = still ? 0 : Math.max(-6, Math.min(6, drag.v))
      delete row.dataset.dragging
      // The click that follows this release fires first; after it, clicks count again.
      setTimeout(() => (drag.moved = 0), 0)
    }
    const onClick = (e: MouseEvent) => {
      if (drag.moved > 6) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const noNativeDrag = (e: DragEvent) => e.preventDefault()
    row.addEventListener('pointerdown', onDown)
    row.addEventListener('pointermove', onMove)
    row.addEventListener('pointerup', onUp)
    row.addEventListener('pointercancel', onUp)
    row.addEventListener('click', onClick, true)
    row.addEventListener('dragstart', noNativeDrag)

    const start = () => {
      if (running || !activeRef.current) return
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
    io.observe(row)
    const onVis = () => (document.hidden || !seen || !activeRef.current ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    kick.current = onVis
    place()
    return () => {
      stop()
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      row.removeEventListener('pointerdown', onDown)
      row.removeEventListener('pointermove', onMove)
      row.removeEventListener('pointerup', onUp)
      row.removeEventListener('pointercancel', onUp)
      row.removeEventListener('click', onClick, true)
      row.removeEventListener('dragstart', noNativeDrag)
    }
  }, [gap, inset])

  useEffect(() => {
    activeRef.current = active
    kick.current()
  }, [active])

  return (
    <ul
      ref={rowRef}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') hover.current = true
      }}
      onPointerLeave={() => (hover.current = false)}
      className="drift-row relative cursor-grab touch-pan-y select-none overflow-hidden py-8 data-[dragging]:cursor-grabbing"
    >
      {/* Keeps the row as tall as a card (the cards themselves are positioned by hand). */}
      <li aria-hidden className={cn(cardClass, 'invisible')}>
        {render(FEATURED[0], 0)}
      </li>
      {FEATURED.map((p, i) => (
        <li
          key={p.slug}
          ref={(el) => {
            cardRefs.current[i] = el
          }}
          className={cn(cardClass, 'absolute left-0 top-8 will-change-transform')}
          style={{ transform: 'translate3d(-200vw, 0, 0)' }}
        >
          {render(p, i)}
        </li>
      ))}
    </ul>
  )
}

/** One project: just its image, linking to the case study, with "View project" on hover. */
function ProjectImage({ project }: { project: Project }) {
  const Wrapper = project.href ? 'a' : 'div'
  return (
    <div className="size-full">
      <Wrapper
        {...(project.href ? { href: project.href } : {})}
        aria-label={`${project.client}: ${project.line}`}
        data-cursor="link"
        className="group/card relative block size-full overflow-hidden border border-line bg-card outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60"
      >
        <CardMedia media={project.media} label={project.client} active />
        <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center bg-bg/0 transition-colors duration-500 group-hover/card:bg-bg/30 group-focus-visible/card:bg-bg/30">
          <span className="flex translate-y-2 items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-[15px] font-medium text-bg opacity-0 shadow-[0_10px_40px_rgb(0_0_0/0.45)] transition-[opacity,translate] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-visible/card:translate-y-0 group-focus-visible/card:opacity-100">
            {project.href ? 'View project' : 'Coming soon'}
            {project.href && (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        </span>
      </Wrapper>
    </div>
  )
}

/** A project's cover. A video plays while `active` and on screen; pass `hovered` to play it only on hover instead (on touch screens, which have no hover, it plays on screen). */
export function CardMedia({ media, label, active, hovered }: { media: Media; label: string; active: boolean; hovered?: boolean }) {
  if (media.kind === 'chomp') return <ChompVisual />
  if (media.kind === 'soon')
    return (
      <div className="grid size-full place-items-center bg-card">
        <span className="font-display text-[clamp(1.25rem,2.2vw,2rem)] tracking-[-0.02em] text-muted">Coming soon</span>
      </div>
    )
  if (media.kind === 'video') return <LoopVideo media={media} label={label} active={active} hovered={hovered} />
  return (
    <img
      src={media.src}
      alt={`${label} screens`}
      className={cn('size-full transition-[transform] duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]', media.fit === 'contain' ? 'object-contain' : 'object-cover')}
      style={{ objectPosition: media.position ?? 'center', background: media.bg }}
    />
  )
}

/**
 * Plays while it is the project in front and on screen; otherwise paused. With `hovered` given, it
 * waits on its first frame until the pointer is over the card, plays from the start, and goes back
 * to the first frame when the pointer leaves.
 */
function LoopVideo({ media, label, active, hovered }: { media: Extract<Media, { kind: 'video' }>; label: string; active: boolean; hovered?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const inView = useInView(ref, { margin: '-10%' })
  const onHover = hovered !== undefined && window.matchMedia('(hover: hover)').matches
  // Rewinding to frame 0 hides the browser's poster (and Chomp's first frame is black), so the
  // poster sits on top as an image until the video is actually playing.
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const play = active && inView && (!onHover || hovered) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (play) v.play().catch(() => {})
    else {
      v.pause()
      if (onHover && !hovered) {
        v.currentTime = 0
        setPlaying(false)
      }
    }
  }, [inView, active, hovered, onHover])
  const zoom = 'transition-transform duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]'
  return (
    <div className="relative size-full">
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="metadata"
        poster={media.poster}
        onPlaying={() => setPlaying(true)}
        aria-label={`${label} walkthrough`}
        className={cn('size-full object-cover', zoom)}
      >
        <source src={media.webm} type="video/webm" />
        <source src={media.mp4} type="video/mp4" />
      </video>
      <img
        src={media.poster}
        alt=""
        aria-hidden
        className={cn('pointer-events-none absolute inset-0 size-full object-cover transition-[opacity,transform] duration-300 group-hover/card:scale-[1.03]', playing && 'opacity-0')}
      />
    </div>
  )
}
