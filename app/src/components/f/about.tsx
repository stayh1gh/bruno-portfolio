import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Rocket } from 'lucide-react'
import { ABOUT_F, CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { EXPO, GUTTER } from './option'

/**
 * Second section on the page: what I care about and how I work, as one block of large body text in
 * three short paragraphs, left-aligned in a centred column. Its words fill from dim to white in reading order as it scrolls
 * through the screen (after Orvante Agency's manifesto on MotionSites), then a "Get in touch"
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

  // The statement fills while it travels from low on the screen to a bit above the middle.
  const statementRef = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: statementRef, offset: ['start 0.85', 'end 0.45'] })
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
              <Word progress={scrollYProgress} range={[i / (n + EDGE), (i + EDGE) / (n + EDGE)]} still={!!reduce}>
                {word}
              </Word>
            </span>
          ),
        )}
      </motion.p>


      <motion.div {...rise(0.2)} className="mt-10 flex w-full max-w-[52rem] justify-start">
        <Button asChild variant="outline" size="lg" className="h-12 px-6">
          <a href={`mailto:${CONTACT_EMAIL}`} className="group/rocket">
            <TextRoll>Get in touch</TextRoll>
            <LaunchingRocket />
          </a>
        </Button>
      </motion.div>
    </section>
  )
}

function Word({ children, progress, range, still }: { children: string; progress: MotionValue<number>; range: [number, number]; still: boolean }) {
  const opacity = useTransform(progress, range, still ? [1, 1] : [0.18, 1])
  return <motion.span style={{ opacity }}>{children}</motion.span>
}

/**
 * The button's rocket. On hover it launches: it flies off up and to the right (the way it points),
 * and a fresh one glides in from the bottom left to take its place. Reverses on leave.
 */
function LaunchingRocket() {
  const icon = 'absolute inset-0 size-4 transition-transform motion-reduce:transition-none'
  return (
    <span aria-hidden className="relative size-4 overflow-hidden">
      <Rocket
        className={cn(icon, 'duration-500 ease-[cubic-bezier(.55,0,.75,.2)] group-hover/rocket:translate-x-[140%] group-hover/rocket:-translate-y-[140%]')}
        strokeWidth={1.75}
      />
      <Rocket
        className={cn(
          icon,
          '-translate-x-[140%] translate-y-[140%] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/rocket:translate-x-0 group-hover/rocket:translate-y-0 group-hover/rocket:delay-200',
        )}
        strokeWidth={1.75}
      />
    </span>
  )
}
