import { useRef } from 'react'
import { motion, useInView } from 'motion/react'
import { CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * Last section: one invitation. On the left "Want to build something?" and a large "Let's talk"
 * (about half the width) that is the email link itself; on the right, a large "Contact me" button
 * (12px corners). A thin footer line closes the page.
 */
export function Contact() {
  const ref = useRef<HTMLDivElement>(null)
  const show = useInView(ref, { once: true, amount: 0.35 })

  return (
    <footer id="contact" aria-label="Contact" className={cn('flex min-h-[86svh] flex-col justify-end pb-6 pt-[14vh] md:pb-8', GUTTER)}>
      <div ref={ref}>
        <div className="flex flex-col gap-12 md:flex-row md:items-end md:justify-between md:gap-8">
          {/* Left: the question and the big line. */}
          <div className="md:w-[56%]">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: EXPO }}
              className="pb-[max(1.4vw,0.9rem)]"
            >
              <p className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg">Want to build something?</p>
            </motion.div>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              aria-label={`Let’s talk: email ${CONTACT_EMAIL}`}
              data-cursor="link"
              className="group/talk block w-[80%] font-display tracking-[-0.025em] text-fg outline-none transition-colors duration-500 hover:text-accent-2 focus-visible:text-accent-2 md:w-full"
            >
              <FitLine text="Let’s talk" show={show} react />
            </a>
          </div>

          {/* Right: one large button. */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: 0.1, ease: EXPO }}
            className="pb-[max(1.2vw,0.6rem)]"
          >
            <Button asChild className="h-14 gap-2.5 rounded-[12px] px-7 text-[18px] md:h-16 md:px-9 md:text-[20px]">
              <a href={`mailto:${CONTACT_EMAIL}`} data-cursor="link">
                <TextRoll>Contact me</TextRoll>
                <ArrowUpRight className="size-5" strokeWidth={1.75} aria-hidden />
              </a>
            </Button>
          </motion.div>
        </div>

        <div className="mt-[max(1.6vw,1.1rem)] border-t border-line pt-5">
          <p className="text-[13px] text-subtle">© 2026 Bruno Paradas</p>
        </div>
      </div>
    </footer>
  )
}
