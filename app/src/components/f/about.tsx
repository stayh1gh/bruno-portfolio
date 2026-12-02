import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Rocket } from 'lucide-react'
import { ABOUT_F, CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { EXPO, GUTTER } from './option'

/**
 * Third section: what I care about and how I work. Everything fades up into place on first view,
 * one after another. First a large statement in the display face,
 * centred, whose words fill from dim to white in reading order as it scrolls through the screen
 * (after Orvante Agency's manifesto on MotionSites); then a smaller white paragraph over two
 * lines, and a "Get in touch" button. Copy: `ABOUT_F` (first entry = statement,
 * second = paragraph).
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
  const [statement, paragraph] = ABOUT_F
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
    <section id="about" aria-label="About" className={cn('flex scroll-mt-10 flex-col items-center pb-[16vh] pt-[26vh] text-center', GUTTER)}>
      <motion.p
        {...rise(0)}
        ref={statementRef}
        className="max-w-[74rem] font-display text-[clamp(1.6rem,2.9vw,3rem)] font-normal leading-[1.25] tracking-[-0.03em] text-fg [text-wrap:balance]"
      >
        {words.map((word, i) =>
          word === '\n' ? (
            <span key={i} aria-hidden className="block h-[0.55em]" />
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

      <motion.p
        {...rise(0.15)}
        className="mt-[max(3.5rem,8vh)] max-w-[48rem] text-[17px] font-medium leading-[1.55] tracking-[-0.01em] text-fg md:text-[20px] [text-wrap:balance]"
      >
        {paragraph.map((seg) => seg.t).join('')}
      </motion.p>

      <motion.div {...rise(0.3)} className="mt-8 flex justify-center">
        <Button asChild variant="outline" size="lg" className="h-12 px-6">
          <a href={`mailto:${CONTACT_EMAIL}`}>
            <TextRoll>Get in touch</TextRoll>
            <Rocket className="size-4" strokeWidth={1.75} aria-hidden />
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
