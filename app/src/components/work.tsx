import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { FEATURED, type Media, type Project } from '@/data'
import { cn } from '@/lib/utils'
import { ChompVisual } from './chomp-visual'

const pad = (n: number) => String(n).padStart(2, '0')

/** How long each project stays in front before the next one drifts in. */
const DWELL_MS = 5200

/**
 * Featured work as a carousel in space. One big project floats in the centre; the next one hangs
 * to the right and the previous one to the left, both small, dim and far away. Every few seconds
 * the centre one drifts off to the left and the next one glides forward to take its place.
 * Everything floats gently. Scrolling does not drive it.
 *
 * There is no text beside the projects: each image is meant to carry its own title (Bruno is
 * making those). Hovering the centre project shows "View project". Clicking a far project brings
 * it to the front.
 *
 * It waits while the pointer is over the centre project, while the section is off screen and
 * while the tab is hidden. With reduced motion nothing moves on its own: clicking the far
 * projects is the way to change.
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

  return (
    <section id="work" ref={sectionRef} aria-label="Featured work" className="relative mx-auto w-full max-w-[2200px] scroll-mt-16 overflow-x-clip px-5 pb-6 pt-24 md:px-8 md:pt-40 xl:px-24">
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
      <div className="relative mx-auto mt-24 aspect-[16/10] w-[84%] max-w-[32rem] lg:mt-20 lg:w-[min(52vw,58rem,calc((100svh-17rem)*1.6))] lg:max-w-none">
        {FEATURED.map((p, i) => (
          <CarouselCard key={p.slug} project={p} place={placeOf(i, active, n)} wide={wide} index={i} reduce={reduce} onPick={() => setActive(i)} onHover={setHover} />
        ))}
      </div>
    </section>
  )
}

/** Desktop layout or not (the far projects sit elsewhere on narrow screens). */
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

type Place = 'front' | 'next' | 'prev' | 'gone' | 'waiting'

function placeOf(i: number, active: number, n: number): Place {
  const d = (i - active + n) % n
  if (d === 0) return 'front'
  if (d === 1) return 'next'
  if (d === n - 1) return 'prev'
  return d === n - 2 ? 'gone' : 'waiting'
}

/**
 * Where a project hangs, relative to the centre box (x and y in % of the box). No rotation:
 * distance is only size, dimness and a little blur. "next" is far off to the right and "prev" far
 * off to the left, level with each other and with a wide gap to the centre image. "waiting" (right) and "gone" (left) are out of sight a
 * little further out, so projects fade in and out at the edges instead of popping.
 */
function target(place: Place, wide: boolean) {
  const far = { scale: 0.18, opacity: 0.72, filter: 'blur(2px) brightness(0.7)' }
  const hidden = { scale: 0.08, opacity: 0, filter: 'blur(6px) brightness(0.5)' }
  switch (place) {
    case 'front':
      return { x: '0%', y: '0%', scale: 1, opacity: 1, filter: 'blur(0px) brightness(1)' }
    // Next and previous sit level with each other, well clear of the centre image.
    case 'next':
      return wide ? { x: '80%', y: '0%', ...far } : { x: '36%', y: '-68%', ...far, scale: 0.22 }
    case 'prev':
      return wide ? { x: '-80%', y: '0%', ...far } : { x: '-36%', y: '-68%', ...far, scale: 0.22 }
    case 'gone':
      return wide ? { x: '-104%', y: '0%', ...hidden } : { x: '-70%', y: '-68%', ...hidden }
    default:
      return wide ? { x: '104%', y: '0%', ...hidden } : { x: '70%', y: '-68%', ...hidden }
  }
}

function CarouselCard({
  project,
  place,
  wide,
  index,
  reduce,
  onPick,
  onHover,
}: {
  project: Project
  place: Place
  wide: boolean
  index: number
  reduce: boolean
  onPick: () => void
  onHover: (on: boolean) => void
}) {
  const front = place === 'front'
  const far = place === 'next' || place === 'prev'
  const frame = 'relative size-full overflow-hidden border border-line bg-card shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)]'
  const media = <CardMedia media={project.media} label={project.client} active={front} />
  return (
    <motion.div
      initial={false}
      animate={target(place, wide)}
      transition={reduce ? { duration: 0 } : { duration: 1.7, ease: [0.65, 0, 0.2, 1] }}
      style={{ zIndex: front ? 3 : far ? 2 : 1 }}
      className={cn('absolute inset-0', !front && !far && 'pointer-events-none')}
      aria-hidden={!front}
    >
      {/* A slow drift, each project on its own rhythm. */}
      <motion.div
        className="size-full"
        animate={reduce ? undefined : { y: [0, -12, 0], rotate: [0, index % 2 ? -0.7 : 0.7, 0] }}
        transition={{ duration: 7 + (index % 3), repeat: Infinity, ease: 'easeInOut', delay: -index * 1.3 }}
      >
        {front ? (
          <FrontCard project={project} frame={frame} onHover={onHover}>
            {media}
          </FrontCard>
        ) : (
          <button type="button" tabIndex={far ? 0 : -1} onClick={onPick} aria-label={`Show ${project.client}`} data-cursor="link" className={cn(frame, 'block text-left outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60')}>
            {media}
          </button>
        )}
      </motion.div>
    </motion.div>
  )
}

/** The project in front: a link to its case study, with "View project" appearing on hover. */
function FrontCard({ project, frame, onHover, children }: { project: Project; frame: string; onHover: (on: boolean) => void; children: React.ReactNode }) {
  const Wrapper = project.href ? 'a' : 'div'
  return (
    <Wrapper
      {...(project.href ? { href: project.href } : {})}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      aria-label={`${project.line} — ${project.client}`}
      data-cursor="link"
      className={cn(frame, 'group/card block outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60')}
    >
      <h3 className="sr-only">{project.line}</h3>
      {children}
      <span aria-hidden className="absolute inset-0 grid place-items-center bg-bg/0 transition-colors duration-500 group-hover/card:bg-bg/35 group-focus-visible/card:bg-bg/35">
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
