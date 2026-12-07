import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { ABOUT_LONG, CAREER, CONTACT_EMAIL, type Job } from '@/data'

/**
 * About (`#about`), a white page like Work and Resume: the glass pill nav, then a hello in Marcellus
 * beside Bruno's astronaut portrait, his longer description (`ABOUT_LONG`), his experience on a
 * timeline that fills as you scroll (each job's summary opens as the line reaches it, after the live
 * site's About overlay), what he works with, and a closing invitation to talk.
 */

const SERIF = "'Marcellus', 'Instrument Serif', Georgia, serif"
const SANS = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const EASE = [0.2, 0.7, 0.2, 1] as const
const INK = '#0c0f20'
const MUTED = '#5b6070'
const SUBTLE = '#8a8f9c'

/** Each company's square logo, as on the globe's pins. */
const LOGO: Record<string, string> = {
  BuzzFeed: '/globe/logos/buzzfeed.jpg',
  'Katapult Labs': '/globe/logos/katapult.jpg',
  'Walmart Marketplace': '/globe/logos/walmart.jpg',
  MillionPugs: '/globe/logos/millionpugs.jpg',
  Tribe: '/globe/logos/tribe.jpg',
  Smartify: '/globe/logos/smartify.jpg',
  'frete.com': '/globe/logos/frete.jpg',
  Loadsmart: '/globe/logos/loadsmart.jpg',
  Jusbrasil: '/globe/logos/jusbrasil.jpg',
}

const SKILLS = [
  'Product, UX & UI Design',
  'AI-Native Design & Agent Workflows',
  'Design Engineering',
  'Design Systems for people and agents',
  'B2B, Marketplaces & Internal Tools',
  'User Research & Data-Driven Design',
  'Design Leadership & DesignOps',
  'Web & Mobile Apps',
  'Prototyping',
]
const TOOLS = ['Figma', 'FigJam', 'Claude', 'Cursor', 'Codex', 'Figma Make', 'React', 'HTML & CSS', 'JavaScript', 'Git', 'Photoshop', 'Illustrator']
const LANGUAGES = ['English', 'Portuguese', 'Spanish', 'Japanese', 'Italian']

export function AboutPage({ nav, reduce }: { nav: ReactNode; reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => ref.current?.focus({ preventScroll: true }), [])
  const rise = (k: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 40 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : 1.1, delay: reduce ? 0 : 0.55 + k * 0.08, ease: EASE },
  })
  // Sections further down come up as they scroll into view.
  const reveal = {
    initial: { opacity: 0, y: reduce ? 0 : 32 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { root: ref, once: true, amount: 0.2 },
    transition: { duration: reduce ? 0 : 0.9, ease: EASE },
  }
  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-white outline-none"
      style={{ fontFamily: SANS, color: INK }}
      exit={{ opacity: 1 }} // it goes behind the curtain, not before
      transition={{ duration: 0 }}
    >
      {nav}
      <div className="mx-auto w-full max-w-[1140px] px-[clamp(20px,4vw,48px)]">
        {/* Hello: the words at the left, the portrait at the right (above them on phones). */}
        <section className="mt-[clamp(48px,10vh,120px)] grid items-center gap-[clamp(32px,5vw,80px)] md:grid-cols-[1fr_minmax(260px,400px)]">
          <div className="max-md:order-2">
            <motion.h1 {...rise(0)} className="text-[clamp(48px,6.4vw,96px)] leading-[0.98] tracking-[-0.02em]" style={{ fontFamily: SERIF }}>
              Hi, I’m Bruno.
            </motion.h1>
            <motion.p {...rise(1)} className="mt-5 text-[clamp(17px,1.4vw,20px)] leading-[1.45]" style={{ color: MUTED }}>
              Senior Product Designer & Design Engineer, from Salvador, Brazil, working with teams across the world.
            </motion.p>
            <div className="mt-8 flex flex-col gap-4">
              {ABOUT_LONG.map((t, i) => (
                <motion.p key={t} {...rise(2 + i)} className="max-w-[40em] text-[clamp(16px,1.15vw,18px)] leading-[1.6] text-[#2a3344]">
                  {t}
                </motion.p>
              ))}
            </div>
          </div>
          <motion.figure {...rise(1)} className="max-md:order-1 max-md:mx-auto max-md:w-[min(72vw,320px)]">
            <img
              src="/images/avatar.webp"
              alt="Bruno, drawn as an astronaut"
              className="aspect-square w-full rounded-[24px] object-cover shadow-[0_30px_60px_-30px_rgba(12,15,32,0.45)] md:rotate-[2deg]"
            />
          </motion.figure>
        </section>

        {/* Experience. */}
        <motion.section {...reveal} className="mt-[clamp(96px,14vw,180px)]">
          <SectionTitle label="Experience">Where I’ve worked</SectionTitle>
          <Timeline scrollRef={ref} reduce={reduce} />
        </motion.section>

        {/* What I work with. */}
        <motion.section {...reveal} className="mt-[clamp(80px,12vw,160px)]">
          <SectionTitle label="Craft">What I bring</SectionTitle>
          <div className="mt-10 grid gap-x-[clamp(32px,5vw,80px)] gap-y-12 md:grid-cols-[2fr_1.4fr]">
            <div>
              <h3 className="text-[13px] font-medium tracking-[0.08em] uppercase" style={{ color: SUBTLE }}>
                Skills
              </h3>
              <Chips items={SKILLS} />
            </div>
            <div className="flex flex-col gap-10">
              <div>
                <h3 className="text-[13px] font-medium tracking-[0.08em] uppercase" style={{ color: SUBTLE }}>
                  Tools
                </h3>
                <Chips items={TOOLS} />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h3 className="text-[13px] font-medium tracking-[0.08em] uppercase" style={{ color: SUBTLE }}>
                    Languages
                  </h3>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#2a3344]">{LANGUAGES.join(', ')}</p>
                </div>
                <div>
                  <h3 className="text-[13px] font-medium tracking-[0.08em] uppercase" style={{ color: SUBTLE }}>
                    Education
                  </h3>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#2a3344]">
                    Universidade Salvador
                    <br />
                    <span style={{ color: SUBTLE }}>2014 — 2019</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* The invitation. */}
        <motion.section {...reveal} className="mt-[clamp(96px,14vw,180px)] mb-[clamp(80px,14vh,160px)] border-t border-[#0c0f20]/10 pt-[clamp(56px,8vw,96px)] text-center">
          <p className="text-[20px]" style={{ fontFamily: SERIF, color: MUTED }}>
            Want to build something?
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-3 inline-block text-[clamp(56px,7.8vw,120px)] leading-none tracking-[-0.02em] transition-colors hover:text-[#fa8072]"
            style={{ fontFamily: SERIF }}
          >
            Let’s talk.
          </a>
          <div className="mt-10 flex items-center justify-center gap-3">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex h-11 items-center rounded-full bg-[#0c0f20] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[#1d2346]"
            >
              Contact me
            </a>
            <a
              href="#resume"
              className="flex h-11 items-center rounded-full border border-[#0c0f20]/15 px-6 text-[15px] font-medium transition-colors hover:bg-[#0c0f20]/[0.05]"
            >
              Resume
            </a>
          </div>
        </motion.section>
      </div>
    </motion.div>
  )
}

function SectionTitle({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-medium tracking-[0.08em] uppercase" style={{ color: SUBTLE }}>
        {label}
      </p>
      <h2 className="mt-3 text-[clamp(36px,4vw,56px)] leading-[1.05] tracking-[-0.02em]" style={{ fontFamily: SERIF }}>
        {children}
      </h2>
    </div>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {items.map((s) => (
        <li key={s} className="rounded-full border border-[#0c0f20]/10 bg-[#f6f7f9] px-4 py-2 text-[15px] leading-none text-[#2a3344]">
          {s}
        </li>
      ))}
    </ul>
  )
}

/**
 * The jobs on a line through each one's dot. A small point travels down the line as you scroll, the
 * line fills dark behind it and each job lights up as it passes; a job's summary keeps its space and
 * fades in as the line reaches it (and out again if you scroll back above it).
 */
function Timeline({ scrollRef, reduce }: { scrollRef: RefObject<HTMLDivElement | null>; reduce: boolean }) {
  const listRef = useRef<HTMLOListElement>(null)
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [ys, setYs] = useState<number[]>([])
  const [h, setH] = useState(0)
  const [active, setActive] = useState(-1)
  const { scrollYProgress } = useScroll({ container: scrollRef, target: listRef, offset: ['start 55%', 'end 80%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 320, damping: 36, restDelta: 0.0005 })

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
  const fill = useTransform(tip, (y) => y - first)
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const y = Math.min(Math.max(v * h, first), last)
    let idx = -1
    ys.forEach((dy, i) => {
      if (y >= dy - 1 && (i > 0 || v > 0.001)) idx = i
    })
    setActive(idx)
  })

  return (
    <ol ref={listRef} className="relative mt-10 pl-9 md:pl-12">
      {ys.length > 1 && (
        <div aria-hidden className="pointer-events-none absolute left-[5px] w-[2px]" style={{ top: first, height: last - first }}>
          <div className="absolute inset-0 rounded-full bg-[#0c0f20]/10" />
          <motion.div className="absolute inset-x-0 top-0 rounded-full bg-[#0c0f20]" style={{ height: reduce ? last - first : fill }} />
          {!reduce && (
            <motion.span
              className="absolute top-0 left-1/2 size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#fa8072] shadow-[0_0_0_1px_#fa8072]"
              style={{ y: fill }}
            />
          )}
        </div>
      )}
      {CAREER.map((job, i) => (
        <JobRow
          key={job.company}
          job={job}
          on={reduce || i <= active}
          dotRef={(el) => {
            dotRefs.current[i] = el
          }}
        />
      ))}
    </ol>
  )
}

function JobRow({ job, on, dotRef }: { job: Job; on: boolean; dotRef: (el: HTMLSpanElement | null) => void }) {
  const logo = LOGO[job.company]
  return (
    <li className="relative border-b border-[#0c0f20]/[0.07] py-7 last:border-b-0 md:py-9">
      <span
        ref={dotRef}
        aria-hidden
        className={`absolute top-[calc(1.75rem+18px)] -left-9 size-3 -translate-y-1/2 rounded-full transition-colors duration-700 md:top-[calc(2.25rem+18px)] md:-left-12 ${on ? 'bg-[#0c0f20]' : 'bg-[#d9dbe1]'}`}
      />
      <div className="grid gap-x-8 gap-y-3 md:grid-cols-[10rem_1fr]">
        <span className="text-[13px] font-medium tracking-[0.06em] uppercase md:pt-[11px]" style={{ color: SUBTLE }}>
          {job.period}
        </span>
        <div>
          <div className="flex items-center gap-3.5">
            {logo && <img src={logo} alt="" className="size-9 shrink-0 rounded-[9px] border border-[#0c0f20]/[0.08] object-cover" />}
            <p className="text-[clamp(18px,1.5vw,21px)] leading-snug font-medium">
              {job.company}
              <span style={{ color: SUBTLE }}> · </span>
              <span style={{ color: MUTED }}>{job.role}</span>
            </p>
          </div>
          {job.summary && (
            <p
              className={`max-w-[46rem] pt-3 text-[16px] leading-[1.65] transition-[opacity,translate] duration-700 ease-[cubic-bezier(.4,0,.2,1)] md:text-[17px] ${on ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'}`}
              style={{ color: MUTED }}
            >
              {job.summary}
            </p>
          )}
        </div>
      </div>
    </li>
  )
}
