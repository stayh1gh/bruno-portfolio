import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { FitLine } from './fit-line'
import { EXPO, GUTTER, OPTION } from './option'

/**
 * Last section: one invitation, as big as the name on the first screen. The giant line is the
 * email link itself; under it the address (click to copy) and the other ways to reach me.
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
        <div className="flex items-center gap-4 pb-[max(1.4vw,0.9rem)]">
          <motion.img
            src="/images/avatar.webp"
            alt="Bruno as an astronaut"
            width={56}
            height={56}
            className="size-12 rounded-full ring-1 ring-line md:size-14"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EXPO }}
            className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg"
          >
            Want to build something?
          </motion.p>
        </div>

        <a
          href={`mailto:${CONTACT_EMAIL}`}
          aria-label={`Let’s talk: email ${CONTACT_EMAIL}`}
          data-cursor="link"
          className={cn('group/talk block font-display tracking-[-0.035em] text-fg outline-none transition-colors duration-500 hover:text-accent-2 focus-visible:text-accent-2', OPTION === 2 && '[font-stretch:82%]')}
        >
          <FitLine text="Let’s talk" show={show} react={OPTION === 2} weight={OPTION === 2 ? 560 : 620} />
        </a>

        <div className="mt-[max(1.6vw,1.1rem)] flex flex-col gap-4 border-t border-line pt-5 text-[15px] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
          </div>
          <p className="text-[13px] text-subtle">
            © 2026 Bruno Paradas · Avatar made with{' '}
            <a href="https://www.magnific.com/free-ai-image/anime-style-character-space_122494274.htm" target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:text-muted">
              Magnific
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}
