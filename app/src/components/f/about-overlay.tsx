import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ABOUT_LONG, CAREER, type Job } from '@/data'
import { closeAbout, useAboutOpen } from '@/lib/about-open'
import { cn } from '@/lib/utils'
import { Overlay } from '../overlay'
import { EXPO } from './option'

/**
 * About, as an overlay over the page (like the earlier versions): a longer description of me, then
 * my work experience as rows (a small period, then company · role and a summary) on a timeline: as the
 * panel scrolls, a glowing point travels down the line, the line fills behind it, and each job's dot
 * lights up and its one-line summary opens as the point reaches it. Opened from the nav's About link and the
 * "about" planet; Esc, Close, a click outside and the back button close it.
 */
export function AboutOverlay() {
  const open = useAboutOpen()
  useEffect(() => {
    const onPop = () => {
      if (!history.state?.about) closeAbout(true)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  return (
    <Overlay open={open} label="About" onClose={() => closeAbout()}>
      {(scrollRef) => <AboutContent scrollRef={scrollRef} />}
    </Overlay>
  )
}

const rise = (i: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay: 0.1 + i * 0.07, ease: EXPO },
})

function AboutContent({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="mx-auto max-w-[60rem] pb-[20vh] pt-6 md:pt-2">
      <motion.h2 {...rise(0)} className="font-display text-[clamp(2rem,3.6vw,3rem)] font-normal leading-none tracking-[-0.035em] text-fg">
        About
      </motion.h2>
      <div className="mt-7 flex max-w-[46rem] flex-col gap-4 md:mt-9">
        {ABOUT_LONG.map((t, i) => (
          <motion.p key={t} {...rise(i + 1)} className="text-[16px] leading-[1.6] text-fg/90 md:text-[18px]">
            {t}
          </motion.p>
        ))}
      </div>
      <motion.div {...rise(ABOUT_LONG.length + 1)} className="mt-16 md:mt-24">
        <Timeline scrollRef={scrollRef} />
      </motion.div>
    </div>
  )
}

/**
 * The jobs on a line through each one's dot. A small glowing point travels down the line as you
 * scroll, the line fills behind it and each job lights up as it passes. It starts when the list's top
 * reaches the middle of the panel and reaches the last job when the list's end is near the bottom,
 * so it runs a little ahead of the scroll and needs no empty space after the list.
 * A job shows only company · role until the point reaches it; then its summary opens (and closes
 * again if you scroll back above it).
 */
function Timeline({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const reduce = useReducedMotion()
  const listRef = useRef<HTMLOListElement>(null)
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [ys, setYs] = useState<number[]>([]) // dot centres, relative to the list
  const [h, setH] = useState(0)
  const [active, setActive] = useState(-1)

  const { scrollYProgress } = useScroll({ container: scrollRef, target: listRef, offset: ['start 50%', 'end 85%'] })
  // The glowing point eases a little behind the scroll; the jobs react to the scroll itself, so
  // summaries open right as the line reaches them.
  const progress = useSpring(scrollYProgress, { stiffness: 320, damping: 36, restDelta: 0.0005 })

  // Offsets, not bounding rects (the list rises in with a transform). Re-measured as summaries open.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      setH(list.offsetHeight)
      setYs(dotRefs.current.map((el) => (el ? (el.offsetParent as HTMLElement).offsetTop + el.offsetTop + el.offsetHeight / 2 : 0)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    return () => ro.disconnect()
  }, [])

  const first = ys[0] ?? 0
  const last = ys[ys.length - 1] ?? 0
  const tip = useTransform(progress, (v) => Math.min(Math.max(v * h, first), last))
  const fillHeight = useTransform(tip, (y) => y - first)
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const y = Math.min(Math.max(v * h, first), last)
    let idx = -1
    ys.forEach((dy, i) => {
      if (y >= dy - 1 && (i > 0 || v > 0.001)) idx = i
    })
    setActive(idx)
  })

  return (
    <ol ref={listRef} className="relative pl-8 md:pl-10">
      {ys.length > 1 && (
        <div aria-hidden className="pointer-events-none absolute left-[5px] w-[2px]" style={{ top: first, height: last - first }}>
          <div className="absolute inset-0 rounded-full bg-line" />
          <motion.div className="absolute inset-x-0 top-0 rounded-full bg-accent/70" style={{ height: reduce ? last - first : fillHeight }} />
          {!reduce && (
            <motion.span
              className="absolute left-1/2 top-0 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_2px_var(--accent)]"
              style={{ y: fillHeight }}
            />
          )}
        </div>
      )}
      {CAREER.map((job, i) => (
        <JobRow
          key={job.company}
          job={job}
          on={reduce || i <= active}
          open={reduce || i <= active}
          dotRef={(el) => {
            dotRefs.current[i] = el
          }}
        />
      ))}
    </ol>
  )
}

function JobRow({ job, on, open, dotRef }: { job: Job; on: boolean; open: boolean; dotRef: (el: HTMLSpanElement | null) => void }) {
  return (
    <li className="relative py-8 md:py-10">
      <span
        ref={dotRef}
        aria-hidden
        className={cn(
          'absolute -left-8 top-[calc(2rem+10px)] size-3 -translate-y-1/2 rounded-full border-2 transition-all duration-500 md:-left-10 md:top-[calc(2.5rem+14px)]',
          on ? 'border-white bg-white shadow-[0_0_12px_var(--accent)]' : 'border-line bg-bg',
        )}
      />
      {/* After brittanychiang.com's experience list: a small period on the left, role · company beside it. */}
      <div className="grid gap-x-8 gap-y-2 md:grid-cols-[9.5rem_1fr]">
        <span className="pt-0.5 text-[13px] font-medium uppercase tracking-[0.06em] text-subtle md:pt-2">{job.period}</span>
        <div>
          <p className="text-[18px] font-medium leading-snug md:text-[20px]">
            <span className="text-fg">{job.company}</span>
            <span className="text-subtle"> · </span>
            <span className="text-muted">{job.role}</span>
          </p>
          {job.summary && (
            <div
              className={cn(
                'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(.2,.7,.2,1)]',
                open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
              )}
            >
              <p className="overflow-hidden">
                <span className="block max-w-[38rem] pt-2 text-[16px] leading-[1.65] text-muted md:text-[17px]">{job.summary}</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
