import { motion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { TypeLine } from './type-line'
import { EXPO, GUTTER } from './option'

/**
 * First screen: it takes the whole viewport. At the bottom, one giant line types
 * "bruno paradas", then deletes it and types "design engineer", then "product designer", and
 * loops; a short line about the work sits above it (Bruno's Figma, node 153:1994).
 * Type style after MotionSites' "Archviz Studio": Oswald 700 uppercase, the second word outlined;
 * Montserrat 200 for the blurb with bold keywords.
 */
export function Hero({ go }: { go: boolean }) {
  const rise = (delay: number) => ({
    initial: false as const,
    animate: go ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(6px)' },
    transition: { duration: 0.9, delay, ease: EXPO },
  })

  return (
    <section id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-[max(1.75rem,3.4vw)]', GUTTER)}>
      <motion.p
        {...rise(0.45)}
        className="max-w-[38rem] pb-[max(1.4vw,0.9rem)] font-[family-name:var(--font-hero-text)] text-[17px] font-extralight leading-[1.45] text-fg/85 md:text-[20px] [text-wrap:pretty]"
      >
        {HERO.blurb.map((part, i) => (part.b ? <strong key={i} className="font-semibold text-fg">{part.t}</strong> : <span key={i}>{part.t}</span>))}
      </motion.p>
      <h1 className="font-[family-name:var(--font-hero)] font-bold uppercase tracking-[0.005em] text-fg">
        <span className="sr-only">{HERO.name}: {HERO.phrases.slice(1).join(', ')}</span>
        <TypeLine phrases={HERO.phrases} go={go} />
      </h1>
    </section>
  )
}
