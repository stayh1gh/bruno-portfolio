import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * Last section: one invitation. On the left "Want to build something?" with a "Contact me" button
 * and a large "Let's talk" (about half the width) that is the email link itself; on the right,
 * "Find me here:" and the address (with copy), LinkedIn and résumé stacked in large type. A thin
 * footer line closes the page.
 */
export function Contact() {
  const ref = useRef<HTMLDivElement>(null)
  const show = useInView(ref, { once: true, amount: 0.35 })
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(t)
  }, [copied])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopied(true)
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`
    }
  }
  const big =
    'font-display text-[clamp(1.35rem,2.1vw,2.125rem)] leading-[1.2] tracking-[-0.025em] text-fg outline-none transition-colors duration-300 hover:text-muted focus-visible:text-accent-2'

  return (
    <footer id="contact" aria-label="Contact" className={cn('flex min-h-[86svh] flex-col justify-end pb-6 pt-[14vh] md:pb-8', GUTTER)}>
      <div ref={ref}>
        <div className="flex flex-col gap-12 md:flex-row md:items-end md:justify-between md:gap-8">
          {/* Left: the question, a button, and the big line. */}
          <div className="md:w-[56%]">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: EXPO }}
              className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-[max(1.4vw,0.9rem)]"
            >
              <p className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg">Want to build something?</p>
              <Button asChild size="md">
                <a href={`mailto:${CONTACT_EMAIL}`} data-cursor="link">
                  <TextRoll>Contact me</TextRoll>
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
                </a>
              </Button>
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

          {/* Right: where to find me, stacked large (after fabio.freire.nom.br). */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: 0.1, ease: EXPO }}
            className="flex flex-col items-start gap-1 pb-[max(1.2vw,0.6rem)] md:items-end md:text-right"
          >
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-subtle md:mb-5">Find me here:</p>
            <div className="flex items-center gap-3 md:flex-row-reverse">
              <a href={`mailto:${CONTACT_EMAIL}`} data-cursor="link" className={big}>
                {CONTACT_EMAIL}
              </a>
              <button
                type="button"
                onClick={copy}
                aria-live="polite"
                className={cn('rounded-full px-2 py-0.5 text-[12px] outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-accent-2/60', copied ? 'bg-accent text-accent-fg' : 'bg-fg/[0.07] text-muted hover:text-fg')}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <a href={LINKS.linkedin} target="_blank" rel="noreferrer" data-cursor="link" className={big}>
              LinkedIn
            </a>
            <a href={LINKS.resume} target="_blank" rel="noreferrer" data-cursor="link" className={big}>
              Résumé
            </a>
          </motion.div>
        </div>

        <div className="mt-[max(1.6vw,1.1rem)] border-t border-line pt-5">
          <p className="text-[13px] text-subtle">© 2026 Bruno Paradas</p>
        </div>
      </div>
    </footer>
  )
}
