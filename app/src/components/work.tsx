import { useEffect, useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { FEATURED, type Media, type Project } from '@/data'
import { Button } from './ui/button'
import { TextRoll } from './fx/text-roll'
import { ArrowSwap } from './fx/arrow-swap'
import { ChompVisual } from './chomp-visual'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Featured work: the featured projects (`FEATURED`: those with a case study, plus Chomp) stacked
 * one under another, each with its image on the left (near the centre) and its text on the right; below `lg` the text sits under the image. Each row
 * fades up as it comes into view and its image floats gently, as if weightless.
 *
 * Plain scrolling, nothing pinned: an earlier version that showed one project at a time, carried
 * in and out by rays of dots, was removed because it took too long to scroll through.
 */
export function Work() {
  return (
    <section id="work" aria-label="Featured work" className="relative mx-auto w-full max-w-[2200px] scroll-mt-16 px-5 pt-24 md:px-8 md:pt-40 xl:px-24">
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

      <ul className="mt-16 flex flex-col gap-20 md:mt-28 lg:gap-32">
        {FEATURED.map((p, i) => (
          <ProjectRow key={p.slug} project={p} index={i} />
        ))}
      </ul>
    </section>
  )
}

function ProjectRow({ project, index }: { project: Project; index: number }) {
  const reduce = useReducedMotion()
  const Wrapper = project.href ? 'a' : 'div'
  const rise = {
    initial: { opacity: 0, y: 40, filter: 'blur(8px)' },
    whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
    viewport: { once: true, amount: 0.2 },
  }
  const rows = [
    ['Client', project.client],
    ['Focus', project.tags.join(', ')],
  ]
  return (
    <li className="flex flex-col items-center justify-center gap-8 lg:flex-row lg:gap-14">
      <motion.div {...rise} transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }} className="w-full max-w-[34rem] shrink-0 lg:w-[min(52vw,47.5rem)] lg:max-w-none">
        {/* A slow drift, each card on its own rhythm. */}
        <motion.div
          animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, index % 2 ? -0.6 : 0.6, 0] }}
          transition={{ duration: 7 + (index % 3), repeat: Infinity, ease: 'easeInOut', delay: -index * 1.3 }}
        >
          <Wrapper
            {...(project.href ? { href: project.href } : {})}
            aria-label={`${project.line} — ${project.client}`}
            data-cursor="view"
            data-cursor-label={project.href ? 'View' : 'Soon'}
            className="group/card relative block aspect-[16/10] overflow-hidden border border-line bg-card shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60"
          >
            <CardMedia media={project.media} label={project.client} />
          </Wrapper>
        </motion.div>
      </motion.div>

      <motion.div {...rise} transition={{ duration: 0.8, delay: 0.1, ease: [0.2, 0.7, 0.2, 1] }} className="w-full max-w-[34rem] lg:w-[22rem] lg:max-w-none">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-subtle">
          {pad(index + 1)} / {pad(FEATURED.length)}
        </p>
        <h3 className="mt-3 text-[26px] font-medium leading-[1.2] tracking-[-0.025em] text-white [text-wrap:balance] lg:text-[34px]">{project.line}</h3>
        <dl className="mt-5 text-[14px] lg:mt-7">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[5rem_1fr] gap-3 border-t border-line py-2.5 last:border-b">
              <dt className="text-subtle">{k}</dt>
              <dd className="text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        {project.href ? (
          <Button asChild variant="outline" size="sm" className="mt-5 lg:mt-6">
            <a href={project.href}>
              <TextRoll>View project</TextRoll>
              <ArrowSwap />
            </a>
          </Button>
        ) : (
          <p className="mt-5 text-[13px] text-subtle lg:mt-6">Case study coming soon</p>
        )}
      </motion.div>
    </li>
  )
}

function CardMedia({ media, label }: { media: Media; label: string }) {
  if (media.kind === 'chomp') return <ChompVisual />
  if (media.kind === 'video') return <LoopVideo media={media} label={label} />
  return (
    <img
      src={media.src}
      alt={`${label} screens`}
      loading="lazy"
      className="size-full object-cover transition-[transform] duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]"
      style={{ objectPosition: media.position ?? 'center', background: media.bg }}
    />
  )
}

/** Plays while on screen, pauses off screen. */
function LoopVideo({ media, label }: { media: Extract<Media, { kind: 'video' }>; label: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const inView = useInView(ref, { margin: '-10%' })
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (inView && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {})
    else v.pause()
  }, [inView])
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
