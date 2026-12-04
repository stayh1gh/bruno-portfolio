import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { Rocket } from 'lucide-react'
import { ABOUT_F, CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { EXPO, GUTTER } from './option'

/**
 * Second section on the page: what I care about and how I work, as one block of large body text in
 * three short paragraphs, left-aligned in a centred column. Once the section is on screen (the page pages
 * straight to it, lib/smooth-scroll.ts), its words fill from dim to white in reading order, all of them,
 * over a few seconds (after Orvante Agency's manifesto on MotionSites), then a "Get in touch"
 * button. Copy: `ABOUT_F[0]`; a "\n" starts a new paragraph.
 */
export function AboutF() {
  const reduce = useReducedMotion()
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-12% 0px' },
    transition: { duration: 1.2, delay, ease: EXPO },
  })

  // The whole statement fills once it is mostly on screen, on a timer rather than with the scroll,
  // so it always finishes; it stays filled after that.
  const statementRef = useRef<HTMLParagraphElement>(null)
  const inView = useInView(statementRef, { once: true, amount: 0.6 })
  const fill = useMotionValue(0)
  useEffect(() => {
    if (!inView) return
    const run = animate(fill, 1, { duration: FILL_SECONDS, delay: 0.35, ease: 'linear' })
    return () => run.stop()
  }, [inView, fill])
  const [statement] = ABOUT_F
  // Words in reading order; a "\n" in the copy starts a new paragraph (rendered as a break).
  const words = statement
    .map((seg) => seg.t)
    .join('')
    .replace(/\n/g, ' \n ')
    .split(' ')
    .filter(Boolean)
  const n = words.length
  const EDGE = 3 // words in the soft edge between filled and dim

  return (
    <section id="about" aria-label="About" className={cn('flex scroll-mt-10 flex-col items-center pb-[16vh] pt-[26vh]', GUTTER)}>
      <motion.p
        {...rise(0)}
        ref={statementRef}
        className="w-full max-w-[52rem] text-left text-[20px] font-medium leading-[1.5] tracking-[-0.015em] text-fg md:text-[26px] [text-wrap:pretty]"
      >
        {words.map((word, i) =>
          word === '\n' ? (
            <span key={i} aria-hidden className="block h-[0.9em]" />
          ) : (
            <span key={i}>
              {i > 0 && words[i - 1] !== '\n' && ' '}
              <Word progress={fill} range={[i / (n + EDGE), (i + EDGE) / (n + EDGE)]} still={!!reduce}>
                {word}
              </Word>
            </span>
          ),
        )}
      </motion.p>


      <motion.div {...rise(0.2)} className="mt-10 flex w-full max-w-[52rem] justify-start">
        <Button asChild variant="outline" size="lg" className="h-12 px-6">
          <a href={`mailto:${CONTACT_EMAIL}`} className="group/rocket">
            Get in touch
            {/* On hover the rocket trembles, as if about to launch (index.css, .rocket-tremble). */}
            <Rocket className="size-4 group-hover/rocket:animate-[rocket-tremble_0.32s_ease-in-out_infinite] motion-reduce:animate-none" strokeWidth={1.75} aria-hidden />
          </a>
        </Button>
      </motion.div>
    </section>
  )
}

const FILL_SECONDS = 3.6 // the whole statement, first word to last

function Word({ children, progress, range, still }: { children: string; progress: MotionValue<number>; range: [number, number]; still: boolean }) {
  const opacity = useTransform(progress, range, still ? [1, 1] : [0.18, 1])
  return <motion.span style={{ opacity }}>{children}</motion.span>
}

