import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * Last section: one invitation. "Want to build something?" on the left with the ways to reach me
 * on the right (address with copy, LinkedIn, résumé), then a large "Let's talk" (about half the
 * width) that is the email link itself, and a thin footer line.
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
  const link = 'text-muted underline decoration-line underline-offset-4 transition-colors duration-300 hover:text-fg hover:decoration-fg/40'

  return (
    <footer id="contact" aria-label="Contact" className={cn('flex min-h-[86svh] flex-col justify-end pb-6 pt-[14vh] md:pb-8', GUTTER)}>
      <div ref={ref}>
        {/* Top row: the question on the left, the ways to reach me on the right. */}
        <div className="flex flex-col gap-4 pb-[max(1.4vw,0.9rem)] md:flex-row md:items-end md:justify-between">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EXPO }}
            className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg"
          >
            Want to build something?
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: 0.1, ease: EXPO }}
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px]"
          >
            <button type="button" onClick={copy} className="group/copy flex items-center gap-2 text-fg outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60">
              <span className="underline decoration-line underline-offset-4 transition-colors duration-300 group-hover/copy:decoration-fg/40">{CONTACT_EMAIL}</span>
              <span aria-live="polite" className={cn('rounded-full px-2 py-0.5 text-[12px] transition-colors duration-300', copied ? 'bg-accent text-accent-fg' : 'bg-fg/[0.07] text-muted')}>
                {copied ? 'Copied' : 'Copy'}
              </span>
            </button>
            <a href={LINKS.linkedin} target="_blank" rel="noreferrer" className={link}>
              LinkedIn
            </a>
            <a href={LINKS.resume} target="_blank" rel="noreferrer" className={link}>
              Résumé
            </a>
          </motion.div>
        </div>

        <a
          href={`mailto:${CONTACT_EMAIL}`}
          aria-label={`Let’s talk: email ${CONTACT_EMAIL}`}
          data-cursor="link"
          className="group/talk block w-[80%] font-display tracking-[-0.025em] text-fg outline-none transition-colors duration-500 hover:text-accent-2 focus-visible:text-accent-2 md:w-[56%]"
        >
          <FitLine text="Let’s talk" show={show} react />
        </a>

        <div className="mt-[max(1.6vw,1.1rem)] border-t border-line pt-5">
          <p className="text-[13px] text-subtle">© 2026 Bruno Paradas</p>
        </div>
      </div>
    </footer>
  )
}
