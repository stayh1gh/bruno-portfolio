import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { FEATURED, type Media, type Project } from '@/data'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { TextRoll } from './fx/text-roll'
import { ArrowSwap } from './fx/arrow-swap'
import { ChompVisual } from './chomp-visual'

const pad = (n: number) => String(n).padStart(2, '0')

/** How long each project stays in front before the next one drifts in. */
const DWELL_MS = 5200

/**
 * Featured work as a carousel in space. One project floats in the centre; the next one hangs
 * to the right, small, dim and far behind. Every few seconds the centre one drifts off to the
 * left into the distance while the next one glides forward to take its place, and a new one
 * appears far away. Everything floats gently. Scrolling does not drive it.
 *
 * It waits while the pointer is over the centre project or its text, while the section is off
 * screen and while the tab is hidden. The bars under the text show the time left and jump to a
 * project when clicked; clicking the far project brings it forward. With reduced motion nothing
 * moves on its own: the bars are the only way to change project.
 */
export function Work() {
  const reduce = !!useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const inView = useInView(sectionRef, { amount: 0.35 })
  const wide = useWide()
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState(false)
  const n = FEATURED.length
  const running = inView && !hover && !reduce

  useEffect(() => {
    if (!running) return
    const t = window.setTimeout(() => setActive((a) => (a + 1) % n), DWELL_MS)
    return () => window.clearTimeout(t)
  }, [running, active, n])

  const project = FEATURED[active]
  const hold = { onPointerEnter: () => setHover(true), onPointerLeave: () => setHover(false) }

  return (
    <section id="work" ref={sectionRef} aria-label="Featured work" className="relative mx-auto w-full max-w-[2200px] scroll-mt-16 overflow-x-clip px-5 pt-24 md:px-8 md:pt-40 xl:px-24">
      <div className="flex justify-center">
        <motion.h2
          initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative text-[44px] font-medium leading-none tracking-[-0.04em] text-white md:text-[72px]"
        >
          Featured Work
          <sup className="absolute -right-9 top-0 font-mono text-[11px] font-normal tracking-normal text-muted">({pad(n)})</sup>
        </motion.h2>
      </div>

      {/* The stage is the centre project's box; every project is placed relative to it. */}
      <div className="relative mx-auto mt-24 aspect-[16/10] w-[78%] max-w-[30rem] md:mt-24 lg:mt-20 lg:w-[min(46vw,44rem,calc((100svh-27rem)*1.6))] lg:max-w-none">
        {FEATURED.map((p, i) => (
          <CarouselCard key={p.slug} project={p} place={placeOf(i, active, n)} wide={wide} index={i} reduce={reduce} onNext={() => setActive(i)} hold={hold} />
        ))}
      </div>

      <div {...hold} className="mx-auto mt-10 flex min-h-[11.5rem] max-w-[40rem] flex-col items-center text-center lg:mt-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={project.slug}
            initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
            transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
            className="flex flex-col items-center"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-subtle">
              {pad(active + 1)} / {pad(n)}
            </p>
            <h3 className="mt-3 text-[26px] font-medium leading-[1.2] tracking-[-0.025em] text-white [text-wrap:balance] lg:text-[32px]">{project.line}</h3>
            <p className="mt-2.5 text-[15px] text-muted">
              {project.client} <span className="text-subtle">·</span> {project.tags.join(', ')}
            </p>
            {project.href ? (
              <Button asChild variant="outline" size="sm" className="mt-5">
                <a href={project.href}>
                  <TextRoll>View project</TextRoll>
                  <ArrowSwap />
                </a>
              </Button>
            ) : (
              <p className="mt-5 flex h-8 items-center text-[13px] text-subtle">Case study coming soon</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Time left on the project in front, and a way to jump. */}
      <div role="tablist" aria-label="Choose a project" className="mt-6 flex justify-center gap-1.5">
        {FEATURED.map((p, i) => (
          <button
            key={p.slug}
            role="tab"
            aria-selected={i === active}
            aria-label={`${p.client}: ${p.line}`}
            onClick={() => setActive(i)}
            className="group/bar flex h-6 w-8 items-center outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60"
          >
            <span className="relative block h-[2px] w-full overflow-hidden rounded-full bg-line transition-colors duration-300 group-hover/bar:bg-fg/30">
              {i === active && (
                <span
                  key={`${active}-${running}`}
                  className="absolute inset-0 origin-left bg-fg"
                  style={running ? { animation: `fill ${DWELL_MS}ms linear forwards` } : undefined}
                />
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** Desktop layout or not (the far project sits elsewhere on narrow screens). */
function useWide() {
  const [wide, setWide] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

type Place = 'front' | 'next' | 'gone' | 'waiting'

function placeOf(i: number, active: number, n: number): Place {
  const d = (i - active + n) % n
  return d === 0 ? 'front' : d === 1 ? 'next' : d === n - 1 ? 'gone' : 'waiting'
}

/**
 * Where a project hangs, relative to the centre box (x and y in % of the box). "next" is far
 * behind to the right; "gone" has drifted off to the left; "waiting" is out of sight, further
 * right and deeper, so it can fade in as it becomes "next".
 */
function target(place: Place, wide: boolean) {
  switch (place) {
    case 'front':
      return { x: '0%', y: '0%', scale: 1, rotateY: 0, opacity: 1, filter: 'blur(0px) brightness(1)' }
    case 'next':
      return wide
        ? { x: '74%', y: '-20%', scale: 0.36, rotateY: -24, opacity: 0.8, filter: 'blur(1.5px) brightness(0.8)' }
        : { x: '46%', y: '-62%', scale: 0.34, rotateY: -20, opacity: 0.8, filter: 'blur(1px) brightness(0.8)' }
    case 'gone':
      return wide
        ? { x: '-92%', y: '10%', scale: 0.3, rotateY: 28, opacity: 0, filter: 'blur(6px) brightness(0.5)' }
        : { x: '-70%', y: '-30%', scale: 0.3, rotateY: 24, opacity: 0, filter: 'blur(6px) brightness(0.5)' }
    default:
      return wide
        ? { x: '118%', y: '-38%', scale: 0.14, rotateY: -30, opacity: 0, filter: 'blur(8px) brightness(0.5)' }
        : { x: '80%', y: '-90%', scale: 0.14, rotateY: -26, opacity: 0, filter: 'blur(8px) brightness(0.5)' }
  }
}

function CarouselCard({
  project,
  place,
  wide,
  index,
  reduce,
  onNext,
  hold,
}: {
  project: Project
  place: Place
  wide: boolean
  index: number
  reduce: boolean
  onNext: () => void
  hold: { onPointerEnter: () => void; onPointerLeave: () => void }
}) {
  const front = place === 'front'
  const next = place === 'next'
  const media = (
    <div className="size-full overflow-hidden border border-line bg-card shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)]">
      <CardMedia media={project.media} label={project.client} active={front} />
    </div>
  )
  return (
    <motion.div
      initial={false}
      animate={target(place, wide)}
      transition={reduce ? { duration: 0 } : { duration: 1.7, ease: [0.65, 0, 0.2, 1] }}
      style={{ transformPerspective: 1400, zIndex: front ? 3 : next ? 2 : 1 }}
      className={cn('absolute inset-0', !front && !next && 'pointer-events-none')}
      aria-hidden={!front}
    >
      {/* A slow drift, each project on its own rhythm. */}
      <motion.div
        className="size-full"
        animate={reduce ? undefined : { y: [0, -12, 0], rotate: [0, index % 2 ? -0.7 : 0.7, 0] }}
        transition={{ duration: 7 + (index % 3), repeat: Infinity, ease: 'easeInOut', delay: -index * 1.3 }}
      >
        {front && project.href ? (
          <a
            {...hold}
            href={project.href}
            aria-label={`${project.line} — ${project.client}`}
            data-cursor="view"
            data-cursor-label="View"
            className="group/card block size-full outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60"
          >
            {media}
          </a>
        ) : front ? (
          <div {...hold} data-cursor="view" data-cursor-label="Soon" className="group/card size-full">
            {media}
          </div>
        ) : (
          <button type="button" tabIndex={next ? 0 : -1} onClick={onNext} aria-label={`Show ${project.client}`} data-cursor="view" data-cursor-label="Next" className="block size-full text-left outline-none">
            {media}
          </button>
        )}
      </motion.div>
    </motion.div>
  )
}

function CardMedia({ media, label, active }: { media: Media; label: string; active: boolean }) {
  if (media.kind === 'chomp') return <ChompVisual />
  if (media.kind === 'video') return <LoopVideo media={media} label={label} active={active} />
  return (
    <img
      src={media.src}
      alt={`${label} screens`}
      className={cn('size-full transition-[transform] duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]', media.fit === 'contain' ? 'object-contain' : 'object-cover')}
      style={{ objectPosition: media.position ?? 'center', background: media.bg }}
    />
  )
}

/** Plays while it is the project in front and on screen; otherwise paused. */
function LoopVideo({ media, label, active }: { media: Extract<Media, { kind: 'video' }>; label: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const inView = useInView(ref, { margin: '-10%' })
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (active && inView && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {})
    else v.pause()
  }, [inView, active])
  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="metadata"
      poster={media.poster}
      aria-label={`${label} walkthrough`}
      className="size-full object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]"
    >
      <source src={media.webm} type="video/webm" />
      <source src={media.mp4} type="video/mp4" />
    </video>
  )
}
