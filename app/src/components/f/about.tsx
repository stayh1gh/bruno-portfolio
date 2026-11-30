import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { ABOUT_F, CAREER, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'

/**
 * Second section: what I like doing and how I work. Organised like a spec sheet (after
 * thiagovitamina.com): a narrow column of labels on the left, the content on the right, hairlines
 * between rows. The opening statement is big (after gustavowascheck.com's about) and lights up
 * word by word as it scrolls through the middle of the screen.
 */
export function AboutF() {
  return (
    <section id="about" aria-label="About" className={cn('scroll-mt-10 pb-[14vh] pt-[20vh]', GUTTER)}>
      <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <Label>About</Label>
        <div>
          <Lead text={ABOUT_F.lead} />
          <Reveal className="mt-8 max-w-[60ch] text-[17px] leading-[1.6] text-muted md:mt-10 md:text-[19px] [text-wrap:pretty]">{ABOUT_F.body}</Reveal>
        </div>
      </div>

      <div className="mt-[12vh] grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <Label>How I work</Label>
        <ul className="border-t border-line">
          {ABOUT_F.ways.map((w) => (
            <Row key={w.title}>
              <span className="text-[19px] font-medium tracking-[-0.015em] text-fg md:text-[22px]">{w.title}</span>
              <span className="text-[16px] leading-[1.5] text-muted md:text-[17px] [text-wrap:pretty]">{w.text}</span>
            </Row>
          ))}
        </ul>
      </div>

      <div className="mt-[12vh] grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <Label>Experience</Label>
        <div>
          <ul className="border-t border-line">
            {CAREER.map((job) => (
              <Row key={job.company} cols="md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,1fr)]">
                <span className="text-[15px] tabular-nums text-subtle">{job.period}</span>
                <span className="text-[19px] font-medium tracking-[-0.015em] text-fg md:text-[22px]">{job.company}</span>
                <span className="text-[16px] text-muted md:text-[17px]">{job.role}</span>
              </Row>
            ))}
          </ul>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            <a href={LINKS.linkedin} target="_blank" rel="noreferrer" className="text-muted underline decoration-line underline-offset-4 transition-colors duration-300 hover:text-fg hover:decoration-fg/40">
              Full history on LinkedIn
            </a>
            <a href={LINKS.resume} target="_blank" rel="noreferrer" className="text-muted underline decoration-line underline-offset-4 transition-colors duration-300 hover:text-fg hover:decoration-fg/40">
              Résumé (PDF)
            </a>
          </p>
        </div>
      </div>
    </section>
  )
}

/** The left-hand label of a block. */
function Label({ children }: { children: string }) {
  return <h2 className="pt-1.5 text-[15px] font-medium text-subtle">{children}</h2>
}

/** Fades up once, when it scrolls into view. */
function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-12% 0px' }}
      transition={{ duration: 0.9, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.p>
  )
}

/** A hairline row. On hover it brightens and a dot slides in from the left. */
function Row({ children, cols = 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]' }: { children: React.ReactNode; cols?: string }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ duration: 0.7, ease: EXPO }}
      className={cn(
        'group/row relative grid items-baseline gap-x-8 gap-y-1 border-b border-line py-5 transition-[padding,background-color] duration-500 ease-[cubic-bezier(.16,1,.3,1)] hover:bg-fg/[0.025] hover:pl-6 md:py-6',
        cols,
      )}
    >
      <span aria-hidden className="absolute left-1.5 top-1/2 size-1.5 -translate-x-3 -translate-y-1/2 rounded-full bg-accent opacity-0 transition-[opacity,translate] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover/row:translate-x-0 group-hover/row:opacity-100" />
      {children}
    </motion.li>
  )
}

/** The big statement: each word goes from dim to full as the paragraph crosses the screen. */
function Lead({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'end 0.5'] })
  const words = text.split(' ')
  return (
    <p ref={ref} className="max-w-[20ch] font-display text-[clamp(2rem,4.6vw,4.6rem)] font-medium leading-[1.06] tracking-[-0.03em] [text-wrap:balance] lg:max-w-[22ch]">
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} from={i / words.length} to={(i + 1.6) / words.length}>
          {w}
        </Word>
      ))}
    </p>
  )
}

function Word({ children, progress, from, to }: { children: string; progress: MotionValue<number>; from: number; to: number }) {
  const opacity = useTransform(progress, [from, Math.min(1, to)], [0.2, 1])
  return (
    <>
      <motion.span style={{ opacity }}>{children}</motion.span>{' '}
    </>
  )
}
