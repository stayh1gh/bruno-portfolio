import { useEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { ArrowDown, X } from 'lucide-react'
import { FEATURED, type Project } from '@/data'
import { CASE_STUDIES, type CaseStudy, type Figure as FigureData, type Section } from '@/case-studies'
import { closeProject, finishClose, settleOpen, useOpenProject, type OpenState } from '@/lib/project-open'
import { pauseSmoothScroll } from '@/lib/smooth-scroll'
import { cn } from '@/lib/utils'
import { CardMedia } from '../work'
import { EXPO } from './option'

/**
 * A project, opened from the Featured work carousel (after MotionSites' Shelf Hero, adapted): the
 * other cards slide off to both sides, the page fades back to the stars, and the picked card lifts
 * with a slight tilt and grows into a large panel that floats in space with a margin of stars
 * around it. Then its cover settles to one side and the title rises in beside it. Closing plays it
 * backwards, into the same slot. Esc, the Close button, the browser's back button and a click on
 * the stars around the panel all close it.
 *
 * Once open, the panel is a page of its own that scrolls inside the margin of stars: the title
 * screen, then the case study (copy in case-studies.ts, carried over from the old static site).
 */
export function ProjectView() {
  const open = useOpenProject()
  const project = open ? FEATURED.find((p) => p.slug === open.slug) : undefined

  useEffect(() => {
    const onPop = () => closeProject(true)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const isOpen = !!open
  const showing = !!open && open.phase !== 'closing'
  useEffect(() => {
    document.documentElement.toggleAttribute('data-project-open', showing)
  }, [showing])
  useEffect(() => {
    if (!isOpen) return
    pauseSmoothScroll(true)
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeProject()
    window.addEventListener('keydown', onKey)
    return () => {
      pauseSmoothScroll(false)
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  return open && project ? <Panel key={open.slug} open={open} project={project} /> : null
}

type Box = { top: number; left: number; width: number; height: number }

/** The panel's final box (a margin of stars all round) and, inside it, where the cover settles. */
function layoutFor(vw: number, vh: number) {
  const m = Math.round(Math.min(32, Math.max(12, vw * 0.025)))
  const W = vw - m * 2
  const H = vh - m * 2
  const wide = vw >= 900
  const pad = Math.round(Math.max(20, W * 0.045))
  const ratio = 786 / 484
  let cover: Box
  if (wide) {
    const width = Math.min(W * 0.52, (H - pad * 2) * ratio)
    const height = width / ratio
    cover = { left: W - pad - width, top: (H - height) / 2, width, height }
  } else {
    const width = W - pad * 2
    cover = { left: pad, top: pad + 52, width, height: width / ratio }
  }
  return { panel: { top: m, left: m, width: W, height: H }, cover, pad, wide }
}

function Panel({ open, project }: { open: NonNullable<OpenState>; project: Project }) {
  const reduce = useReducedMotion()
  const [size, setSize] = useState(() => ({ vw: window.innerWidth, vh: window.innerHeight }))
  useEffect(() => {
    const on = () => setSize({ vw: window.innerWidth, vh: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const { panel, cover, pad, wide } = layoutFor(size.vw, size.vh)
  const { phase, rect } = open
  const settled = phase === 'open'
  const study = CASE_STUDIES[project.slug]
  // The cover as it sits in the card: the panel's whole box while the panel is the card's size.
  const card = { top: 0, left: 0, width: rect.width, height: rect.height, borderRadius: 0 }

  // The cover sits above the scrolling page (so it can travel freely) and follows its scroll. On
  // close it slides back into view as it spreads over the panel again.
  const scroller = useRef<HTMLDivElement>(null)
  const coverY = useMotionValue(0)
  useEffect(() => {
    if (phase === 'closing') animate(coverY, 0, reduce ? { duration: 0 } : { duration: 0.4, ease: EXPO })
  }, [phase, coverY, reduce])

  // Opening: lift, tilt a touch and grow (ease in-out, so it leaves its slot softly and lands softly).
  // Closing: the page fades, then the panel shrinks into the slot as the cover glides back into it.
  const grow = reduce
    ? { duration: 0.01 }
    : { duration: 1.15, ease: [0.76, 0, 0.24, 1] as const, rotate: { duration: 1.15, times: [0, 0.45, 1], ease: 'easeInOut' as const } }
  const shrink = reduce
    ? { duration: 0.01 }
    : { duration: 0.95, delay: 0.2, ease: [0.76, 0, 0.24, 1] as const, rotate: { duration: 0.95, delay: 0.2, times: [0, 0.5, 1], ease: 'easeInOut' as const } }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={project.client}>
      {/* Clicking the stars around the panel closes it too. */}
      <div className="absolute inset-0" onClick={() => closeProject()} />
      <motion.div
        initial={{ ...rect, rotate: 0, borderRadius: 12 }}
        animate={
          phase === 'closing'
            ? { ...rect, rotate: reduce ? 0 : [0, 1.4, 0], borderRadius: 12 }
            : { ...panel, rotate: reduce ? 0 : [0, -2.2, 0], borderRadius: 22 }
        }
        transition={phase === 'closing' ? shrink : grow}
        onAnimationComplete={() => (phase === 'closing' ? finishClose() : settleOpen())}
        className="absolute overflow-hidden border border-fg/[0.12] bg-[#0a0d13]/45 shadow-[0_40px_120px_-20px_rgb(0_0_0/0.8),0_0_80px_-10px_rgb(91_134_255/0.12)] backdrop-blur-[3px]"
      >
        {/* The page: the title screen, then the case study. It scrolls inside the panel. */}
        <AnimatePresence>
          {settled && (
            <motion.div
              key="page"
              ref={scroller}
              data-lenis-prevent
              onScroll={(e) => coverY.set(-Math.min(e.currentTarget.scrollTop, cover.top + cover.height + 40))}
              exit={{ opacity: 0, transition: { duration: 0.25 } }}
              className="absolute inset-0 overflow-y-auto overscroll-contain [scrollbar-color:rgb(232_238_248/0.14)_transparent] [scrollbar-width:thin]"
            >
              <div className="relative flex flex-col" style={{ minHeight: panel.height, padding: pad, paddingTop: pad + 52 }}>
                <div
                  className={wide ? 'flex max-w-[40%] flex-1 flex-col justify-center' : undefined}
                  // On phones the cover sits under the Close button; the text starts below it.
                  style={wide ? undefined : { marginTop: cover.top + cover.height + 28 - pad - 52 }}
                >
                  <Rise i={1}>
                    <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-subtle">
                      {project.client}
                      {project.year && <span className="text-subtle/70"> · {project.year}</span>}
                    </p>
                  </Rise>
                  <Rise i={2}>
                    <h2 className="mt-4 text-balance font-display text-[clamp(2rem,4.2vw,4.4rem)] font-normal leading-[1.02] tracking-[-0.035em] text-fg">
                      {project.line}
                    </h2>
                  </Rise>
                  <Rise i={3}>
                    <p className="mt-5 flex flex-wrap gap-2">
                      {project.tags.map((t) => (
                        <span key={t} className="rounded-full border border-line px-3 py-1 text-[13px] text-muted">
                          {t}
                        </span>
                      ))}
                    </p>
                  </Rise>
                </div>
                {study && (
                  <Rise i={4}>
                    <button
                      onClick={() => scroller.current?.scrollTo({ top: panel.height - pad, behavior: 'smooth' })}
                      data-cursor="link"
                      className="mt-10 flex items-center gap-2 text-[14px] text-muted outline-none transition-colors hover:text-fg focus-visible:text-fg"
                    >
                      <ArrowDown className="size-4" strokeWidth={1.5} aria-hidden />
                      Read the case study
                    </button>
                  </Rise>
                )}
              </div>
              {study && <Study study={study} root={scroller} pad={pad} />}
            </motion.div>
          )}
        </AnimatePresence>

        {/* The cover travels straight from its slot in the card to its place beside the text, in step
            with the panel growing around it (it never fills the whole panel, so it doesn't zoom). */}
        <motion.div style={{ y: coverY }} className="pointer-events-none absolute inset-0">
          <motion.div
            initial={card}
            animate={phase === 'closing' ? card : { ...cover, borderRadius: 14 }}
            transition={phase === 'closing' ? shrink : grow}
            className="absolute overflow-hidden bg-card"
          >
            <CardMedia media={project.media} label={project.client} active />
          </motion.div>
        </motion.div>

        {/* Close stays put while the page scrolls. */}
        <AnimatePresence>
          {settled && (
            <motion.button
              key="close"
              onClick={() => closeProject()}
              data-cursor="link"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.8, delay: 0.3, ease: EXPO } }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              aria-label="Close"
              style={{ top: pad, left: pad }}
              className="group/x absolute z-10 grid size-10 place-items-center rounded-full border border-line bg-[#0a0d13] text-muted outline-none transition-colors hover:border-fg/25 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent-2/60"
            >
              <X className="size-4 transition-transform duration-500 group-hover/x:rotate-90" strokeWidth={1.75} aria-hidden />
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

/** One line of the title screen, rising into place a beat after the one before. */
function Rise({ i, children }: { i: number; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.3 + i * 0.08, ease: EXPO }}
      className="w-fit max-w-full"
    >
      {children}
    </motion.div>
  )
}

/** A block of the case study that fades up as it scrolls into view inside the panel. */
function Reveal({ root, className, children }: { root: RefObject<HTMLDivElement | null>; className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ root, once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 1, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * The case study, laid out like the old project page: intro with the facts beside it, the hero
 * figure, the sections (heading left, text right), every section's images gathered into one
 * gallery, then my role. Projects without a written study show their intro and screens.
 */
function Study({ study, root, pad }: { study: CaseStudy; root: RefObject<HTMLDivElement | null>; pad: number }) {
  const gallery = [...(study.sections ?? []).flatMap((s) => s.media?.images ?? []), ...(study.images ?? [])]
  return (
    <div className="mx-auto flex max-w-[76rem] flex-col gap-[clamp(4rem,9vw,8rem)] pt-[clamp(3rem,8vw,7rem)]" style={{ paddingInline: pad, paddingBottom: pad * 2 }}>
      <Reveal root={root} className="grid gap-10 md:grid-cols-12">
        <div className="flex flex-col gap-5 text-[clamp(1.15rem,1.6vw,1.45rem)] leading-[1.5] text-fg md:col-span-8">
          {study.intro.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
        <dl className="flex flex-col gap-6 text-[14px] md:col-span-3 md:col-start-10">
          <div>
            <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">Year</dt>
            <dd className="mt-2 text-fg">{study.year}</dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">Disciplines</dt>
            <dd className="mt-2 flex flex-col gap-1 text-fg">
              {study.disciplines.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </dd>
          </div>
        </dl>
      </Reveal>

      {[study.hero ?? []].flat().map((f, i) => (
        <Reveal key={i} root={root}>
          <Figure fig={f} />
        </Reveal>
      ))}

      {study.sections?.map((s, i) => (
        <Reveal key={i} root={root} className="grid gap-6 md:grid-cols-12">
          <h3 className="font-display text-[clamp(1.6rem,2.4vw,2.3rem)] font-normal leading-[1.1] tracking-[-0.03em] text-fg md:col-span-4">{s.heading}</h3>
          <div className="md:col-span-7 md:col-start-6">
            <SectionBody s={s} />
          </div>
        </Reveal>
      ))}

      {gallery.length > 0 && (
        <div className="flex flex-col gap-[clamp(2rem,5vw,4rem)]">
          {gallery.map((f, i) => (
            <Reveal key={i} root={root} className={f.narrow || f.natural ? 'mx-auto w-full max-w-3xl' : undefined}>
              <Figure fig={f} />
            </Reveal>
          ))}
        </div>
      )}

      {study.role && (
        <Reveal root={root} className="grid gap-6 md:grid-cols-12">
          <h3 className="font-display text-[clamp(1.6rem,2.4vw,2.3rem)] font-normal leading-[1.1] tracking-[-0.03em] text-fg md:col-span-4">My role</h3>
          <div className="md:col-span-7 md:col-start-6">
            <p className="text-[17px] leading-[1.65] text-muted">{study.role}</p>
            {study.skills && (
              <p className="mt-6 flex flex-wrap gap-2">
                {study.skills.map((t) => (
                  <span key={t} className="rounded-full border border-line px-3 py-1 text-[13px] text-muted">
                    {t}
                  </span>
                ))}
              </p>
            )}
          </div>
        </Reveal>
      )}

      <Reveal root={root} className="flex justify-center">
        <button
          onClick={() => closeProject()}
          data-cursor="link"
          className="flex h-12 items-center gap-2.5 rounded-full border border-line px-6 text-[16px] text-fg outline-none transition-colors hover:border-fg/25 hover:bg-fg/[0.04] focus-visible:ring-2 focus-visible:ring-accent-2/60"
        >
          <X className="size-4" strokeWidth={1.75} aria-hidden />
          Back to the work
        </button>
      </Reveal>
    </div>
  )
}

function Paras({ body }: { body?: string[] }) {
  if (!body?.length) return null
  return (
    <div className="flex flex-col gap-5 text-[17px] leading-[1.65] text-muted">
      {body.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  )
}

function SectionBody({ s }: { s: Section }) {
  if (s.type === 'quote')
    return (
      <>
        <blockquote className="font-display text-[clamp(1.4rem,2.2vw,2rem)] leading-[1.3] tracking-[-0.02em] text-fg">“{s.quote}”</blockquote>
        {s.body && (
          <div className="mt-6">
            <Paras body={s.body} />
          </div>
        )}
      </>
    )
  if (s.type === 'phases')
    return (
      <div className="grid gap-6 sm:grid-cols-2">
        {s.phases?.map((ph) => (
          <div key={ph.title} className="rounded-xl border border-line p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">{ph.title}</p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[15px] text-muted">
              {ph.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  if (s.type === 'stats')
    return (
      <>
        <Paras body={s.body} />
        {s.statsNote && <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">{s.statsNote}</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {s.stats?.map((st) => (
            <div key={st.label} className="rounded-xl border border-line p-5">
              <p className="font-display text-[clamp(2rem,3vw,2.8rem)] leading-none tracking-[-0.03em] text-fg">{st.value}</p>
              <p className="mt-3 text-[14px] text-muted">{st.label}</p>
            </div>
          ))}
        </div>
      </>
    )
  return <Paras body={s.body} />
}

function Figure({ fig }: { fig: FigureData }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        {fig.video ? (
          <video autoPlay muted loop playsInline preload="metadata" poster={fig.video.poster} aria-label={fig.alt} className="block w-full">
            {fig.video.webm && <source src={fig.video.webm} type="video/webm" />}
            {fig.video.mp4 && <source src={fig.video.mp4} type="video/mp4" />}
          </video>
        ) : (
          <img src={fig.src} alt={fig.alt ?? ''} loading="lazy" className="block w-full" />
        )}
      </div>
      {fig.caption && <figcaption className={cn('mt-3 text-[13px] text-subtle')}>{fig.caption}</figcaption>}
    </figure>
  )
}
