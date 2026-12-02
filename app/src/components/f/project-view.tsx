import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { FEATURED, type Project } from '@/data'
import { closeProject, finishClose, settleOpen, useOpenProject, type OpenState } from '@/lib/project-open'
import { pauseSmoothScroll } from '@/lib/smooth-scroll'
import { CardMedia } from '../work'
import { EXPO } from './option'

/**
 * A project, opened from the Featured work carousel (after MotionSites' Shelf Hero, adapted): the
 * other cards slide off to both sides, the page fades back to the stars, and the picked card lifts
 * with a slight tilt and grows into a large panel that floats in space with a margin of stars
 * around it. Then its cover settles to one side and the title rises in beside it. Closing plays it
 * backwards, into the same slot. Esc, the Close button and the browser's back button all close it.
 *
 * For now the panel holds the project's headline facts and a link to the full case study; the case
 * study itself will move in here later.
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

  // Opening: lift, tilt a touch and grow (ease in-out, so it leaves its slot softly and lands softly).
  // Closing: the cover first spreads back over the panel, then the panel shrinks into the slot.
  const grow = reduce
    ? { duration: 0.01 }
    : { duration: 1.15, ease: [0.76, 0, 0.24, 1] as const, rotate: { duration: 1.15, times: [0, 0.45, 1], ease: 'easeInOut' as const } }
  const shrink = reduce
    ? { duration: 0.01 }
    : { duration: 0.95, delay: 0.5, ease: [0.76, 0, 0.24, 1] as const, rotate: { duration: 0.95, delay: 0.5, times: [0, 0.5, 1], ease: 'easeInOut' as const } }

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
        className="absolute overflow-hidden border border-fg/[0.12] bg-[#0a0d13] shadow-[0_40px_120px_-20px_rgb(0_0_0/0.8),0_0_80px_-10px_rgb(91_134_255/0.12)]"
      >
        {/* The cover: fills the card while it travels, then settles beside the text. */}
        <motion.div
          initial={false}
          animate={
            settled
              ? { ...cover, borderRadius: 14 }
              : { top: 0, left: 0, width: '100%', height: '100%', borderRadius: 0 }
          }
          transition={reduce ? { duration: 0.01 } : { duration: settled ? 1 : 0.55, ease: EXPO }}
          className="absolute overflow-hidden bg-card"
        >
          <CardMedia media={project.media} label={project.client} active />
        </motion.div>

        <AnimatePresence>
          {settled && (
            <motion.div
              key="text"
              exit={{ opacity: 0, transition: { duration: 0.25 } }}
              className="absolute inset-0 flex flex-col"
              style={{ padding: pad }}
            >
              <Rise i={0}>
                <button
                  onClick={() => closeProject()}
                  data-cursor="link"
                  className="flex h-9 items-center gap-2 rounded-full border border-line px-4 text-[14px] text-muted outline-none transition-colors hover:border-fg/25 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent-2/60"
                >
                  <X className="size-3.5" strokeWidth={1.75} aria-hidden />
                  Close
                </button>
              </Rise>
              <div
                className={wide ? 'flex max-w-[40%] flex-1 flex-col justify-center' : undefined}
                // On phones the cover sits under the Close button; the text starts below it.
                style={wide ? undefined : { marginTop: cover.top + cover.height + 28 - pad - 36 }}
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
                {project.href && (
                  <Rise i={4}>
                    <a
                      href={project.href}
                      data-cursor="link"
                      className="mt-8 inline-flex h-12 items-center gap-2.5 rounded-full bg-fg px-6 text-[16px] font-medium text-bg outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent-2/60"
                    >
                      Read the case study
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                        <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </a>
                  </Rise>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

/** One line of the panel's text, rising into place a beat after the one before. */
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
