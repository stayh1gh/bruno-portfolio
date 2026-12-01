import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * Last section: one invitation. "Want to build something?", then a giant "Let's talk" with an
 * arrow at its end, as wide as the page; the whole line is the button that opens an email.
 * A thin footer line closes the page.
 */
export function Contact() {
  const ref = useRef<HTMLDivElement>(null)
  const show = useInView(ref, { once: true, amount: 0.35 })
  const reduce = useReducedMotion()

  return (
    <footer id="contact" aria-label="Contact" className={cn('flex min-h-[86svh] flex-col justify-end pb-6 pt-[14vh] md:pb-8', GUTTER)}>
      <div ref={ref}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: EXPO }}
          className="pb-[max(1.4vw,0.9rem)]"
        >
          <p className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg">Want to build something?</p>
        </motion.div>

        {/* The giant line, with its arrow, is the email button. */}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          aria-label={`Let’s talk: email ${CONTACT_EMAIL}`}
          data-cursor="link"
          className="group/talk flex items-start gap-[3%] font-display tracking-[-0.025em] text-fg outline-none transition-colors duration-500 hover:text-accent-2 focus-visible:text-accent-2"
        >
          <span className="min-w-0 flex-1">
            <FitLine text="Let’s talk" show={show} react />
          </span>
          {/* As tall as the capitals and as heavy as their strokes; it rises in after the line. */}
          <motion.svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={4.6}
            strokeLinecap="square"
            strokeLinejoin="miter"
            initial={false}
            animate={show || reduce ? { opacity: 1, y: '0%' } : { opacity: 0, y: '40%' }}
            transition={{ duration: 1.25, delay: 0.2, ease: EXPO }}
            className="mt-[1.1%] w-[13%] shrink-0"
          >
            <g className="transition-transform duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/talk:translate-x-[1.5px] group-hover/talk:-translate-y-[1.5px]">
              <path d="M3.5 20.5 17.5 6.5M7 4.5h12.5V17" />
            </g>
          </motion.svg>
        </a>

        <div className="mt-[max(1.6vw,1.1rem)] border-t border-line pt-5">
          {/* On the right: the sound control sits in the bottom-left corner. */}
          <p className="text-right text-[13px] text-subtle">© 2026 Bruno Paradas</p>
        </div>
      </div>
    </footer>
  )
}
