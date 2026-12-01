import { motion } from 'motion/react'
import { Rocket } from 'lucide-react'
import { ABOUT_F, CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { EXPO, GUTTER } from './option'

/**
 * Second section: what I care about and how I work, as two short paragraphs in a narrow centred
 * column with a lot of room around it, some phrases stepping back in grey, and a small "Get in
 * touch" button (Bruno's Figma, node 153:1994).
 */
export function AboutF() {
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 18, filter: 'blur(6px)' },
    whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
    viewport: { once: true, margin: '-12% 0px' },
    transition: { duration: 0.9, delay, ease: EXPO },
  })
  return (
    <section id="about" aria-label="About" className={cn('flex scroll-mt-10 justify-center pb-[16vh] pt-[20vh]', GUTTER)}>
      <div className="flex w-full max-w-[29rem] flex-col gap-[26px] text-[19px] font-medium leading-[1.6] tracking-[-0.01em] text-fg md:text-[21px]">
        {ABOUT_F.map((paragraph, i) => (
          <motion.p key={i} {...rise(i * 0.12)} className="[text-wrap:pretty]">
            {paragraph.map((seg, j) => (
              <span key={j} className={seg.quiet ? 'text-subtle' : undefined}>
                {seg.t}
              </span>
            ))}
          </motion.p>
        ))}
        <motion.div {...rise(0.3)} className="flex justify-center">
          <Button asChild variant="outline" size="sm">
            <a href={`mailto:${CONTACT_EMAIL}`}>
              <TextRoll>Get in touch</TextRoll>
              <Rocket className="size-3.5" strokeWidth={1.75} aria-hidden />
            </a>
          </Button>
        </motion.div>
      </div>
    </section>
  )
}
