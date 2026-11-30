import { useEffect, useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { FEATURED, type Media, type Project } from '@/data'
import { cn } from '@/lib/utils'
import { ChompVisual } from './chomp-visual'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Featured work as a grid: three across, two rows (six projects), after a reference Bruno shared.
 * Each card is the project's image with a dark fade at the bottom carrying its name and a tag
 * pill. Cards fade up in turn as the grid comes into view, and each one floats gently on its own
 * rhythm, as if weightless. Hovering a card zooms its image a little and shows "View project".
 */
export function Work() {
  return (
    <section id="work" aria-label="Featured work" className="relative mx-auto w-full max-w-[2200px] scroll-mt-16 px-5 pb-24 pt-24 md:px-8 md:pb-40 md:pt-40 xl:px-24">
      <div className="flex justify-center">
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

      <ul className="mx-auto mt-14 grid max-w-[1320px] gap-5 sm:grid-cols-2 md:mt-24 md:gap-7 lg:grid-cols-3">
        {FEATURED.map((p, i) => (
          <ProjectCard key={p.slug} project={p} index={i} />
        ))}
      </ul>
    </section>
  )
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const reduce = useReducedMotion()
  const Wrapper = project.href ? 'a' : 'div'
  return (
    <motion.li
      initial={{ opacity: 0, y: 36, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, delay: (index % 3) * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {/* A slow drift, each card on its own rhythm. */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -9, 0], rotate: [0, index % 2 ? -0.5 : 0.5, 0] }}
        transition={{ duration: 6.5 + (index % 3) * 1.1, repeat: Infinity, ease: 'easeInOut', delay: -index * 1.7 }}
      >
        <Wrapper
          {...(project.href ? { href: project.href } : {})}
          aria-label={`${project.client}: ${project.line}`}
          data-cursor="link"
          className="group/card relative block aspect-[3/2] overflow-hidden border border-line bg-card shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)] outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60"
        >
          <CardMedia media={project.media} label={project.client} active />
          {/* Dark fade so the name reads on any image. */}
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black via-black/75 to-transparent" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start gap-2 p-5 md:p-6">
            <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-white md:text-[24px]">{project.client}</span>
            <span className="rounded-full bg-fg px-2.5 py-[3px] text-[12px] font-semibold leading-tight text-bg">{project.tags[0]}</span>
          </span>
          {/* On hover: where a click goes. */}
          <span
            aria-hidden
            className="pointer-events-none absolute right-4 top-4 flex translate-y-1 items-center gap-1.5 rounded-full bg-fg px-3.5 py-2 text-[13px] font-medium text-bg opacity-0 shadow-[0_10px_30px_rgb(0_0_0/0.45)] transition-[opacity,translate] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-visible/card:translate-y-0 group-focus-visible/card:opacity-100"
          >
            {project.href ? 'View project' : 'Coming soon'}
            {project.href && (
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden>
                <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        </Wrapper>
      </motion.div>
    </motion.li>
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
