import { motion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { TypeLine } from './type-line'
import { EXPO, GUTTER } from './option'

/**
 * First screen: it takes the whole viewport. At the bottom, one giant lowercase line types
 * "bruno paradas", then deletes it and types "design engineer", then "product designer", and
 * loops; a short line about the work sits above it (Bruno's Figma, node 153:1994).
 */
export function Hero({ go }: { go: boolean }) {
  const rise = (delay: number) => ({
    initial: false as const,
    animate: go ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(6px)' },
    transition: { duration: 0.9, delay, ease: EXPO },
  })

  return (
    <section id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-[max(1.75rem,3.4vw)]', GUTTER)}>
      <motion.p {...rise(0.45)} className="max-w-[36rem] pb-[max(1.4vw,0.9rem)] text-[16px] leading-[1.5] text-muted md:text-[18px] [text-wrap:pretty]">
        {HERO.blurb}
      </motion.p>
      <h1 className="font-display font-normal tracking-[-0.025em] text-fg">
        <span className="sr-only">{HERO.name}: {HERO.phrases.slice(1).join(', ')}</span>
        <TypeLine phrases={HERO.phrases} go={go} />
      </h1>
    </section>
  )
}
