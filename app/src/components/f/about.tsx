import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { ABOUT_F } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'

/**
 * Second section: what I like doing, in two paragraphs. A narrow label column on the left (after
 * thiagovitamina.com), the content on the right. The opening statement is big (after
 * gustavowascheck.com's about) and lights up word by word as it scrolls through the middle of the
 * screen. The "How I work" and "Experience" rows that used to follow were removed at Bruno's
 * request (2026-12-01); `ABOUT_F.ways` and `CAREER` in data.ts still hold that content.
 */
export function AboutF() {
  return (
    <section id="about" aria-label="About" className={cn('scroll-mt-10 pb-[16vh] pt-[20vh]', GUTTER)}>
      <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <Label>About</Label>
        <div>
          <Lead text={ABOUT_F.lead} />
          <Reveal className="mt-8 max-w-[60ch] text-[17px] leading-[1.6] text-muted md:mt-10 md:text-[19px] [text-wrap:pretty]">{ABOUT_F.body}</Reveal>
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
