import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ABOUT_LONG, CAREER, type Job } from '@/data'
import { closeAbout, useAboutOpen } from '@/lib/about-open'
import { cn } from '@/lib/utils'
import { Overlay } from '../overlay'
import { EXPO } from './option'

/**
 * About, as an overlay over the page (like the earlier versions): a longer description of me, then
 * my work experience as rows (period, company · role, logo on the right) on a timeline: as the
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
    <div className="mx-auto max-w-[60rem] pb-[30vh] pt-6 md:pt-2">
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
 * The jobs on a line through each one's dot. A small glowing point travels down the line following a
 * reading line 68% down the panel; the line fills behind it and each job lights up as it passes.
 * A job's summary opens the first time it lights up and stays open.
 */
function Timeline({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const reduce = useReducedMotion()
  const listRef = useRef<HTMLOListElement>(null)
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [ys, setYs] = useState<number[]>([]) // dot centres, relative to the list
  const [h, setH] = useState(0)
  const [active, setActive] = useState(-1)
  const [reached, setReached] = useState(-1) // furthest job lit so far (its summary stays open)

  const { scrollYProgress } = useScroll({ container: scrollRef, target: listRef, offset: ['start 68%', 'end 68%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.0005 })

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
  useMotionValueEvent(tip, 'change', (y) => {
    let idx = -1
    ys.forEach((dy, i) => {
      if (y >= dy - 1 && (i > 0 || progress.get() > 0.001)) idx = i
    })
    setActive(idx)
    setReached((r) => Math.max(r, idx))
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
          open={reduce || i <= reached}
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
    <li className={cn('relative border-t border-line py-5 transition-opacity duration-500 last:border-b md:py-8', on ? 'opacity-100' : 'opacity-45')}>
      <span
        ref={dotRef}
        aria-hidden
        className={cn(
          'absolute -left-8 top-[calc(1.25rem+11px)] size-3 -translate-y-1/2 rounded-full border-2 transition-all duration-500 md:-left-10 md:top-[calc(2rem+16px)]',
          on ? 'border-white bg-white shadow-[0_0_12px_var(--accent)]' : 'border-line bg-bg',
        )}
      />
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 md:grid-cols-[10.5rem_1fr_auto]">
        <span className="font-mono text-[14px] tabular-nums text-subtle max-md:col-span-2 max-md:mb-1 md:text-[15px]">{job.period.replace(' — ', '–')}</span>
        <p className="text-[19px] md:text-[22px]">
          <span className="font-medium text-fg">{job.company}</span>
          <span className="text-subtle"> · </span>
          <span className="text-muted">{job.role}</span>
        </p>
        <Logo job={job} />
      </div>
      {job.summary && (
        <div
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-700 ease-[cubic-bezier(.2,.7,.2,1)] md:pl-[calc(10.5rem+1.5rem)]',
            open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )}
        >
          <p className="overflow-hidden">
            <span className="block max-w-[38rem] pt-2.5 text-[16px] leading-[1.6] text-muted md:text-[19px]">{job.summary}</span>
          </p>
        </div>
      )}
    </li>
  )
}

function Logo({ job }: { job: Job }) {
  return job.mask ? (
    <span
      aria-hidden
      className="size-8 bg-fg"
      style={{ mask: `url(${job.logo}) center / contain no-repeat`, WebkitMask: `url(${job.logo}) center / contain no-repeat` }}
    />
  ) : (
    <img src={job.logo} alt="" className="size-8 rounded-[7px] object-contain" />
  )
}
