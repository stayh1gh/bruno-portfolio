import { motion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * First screen: it takes the whole viewport and the name runs edge to edge at the bottom, with
 * the role and a short line about the work just above it. The dot galaxy (dot-field.tsx) fills
 * the space over the type.
 */
export function Hero({ go }: { go: boolean }) {
  const rise = (delay: number) => ({
    initial: false as const,
    animate: go ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(6px)' },
    transition: { duration: 0.9, delay, ease: EXPO },
  })

  return (
    <section id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-5 md:pb-7', GUTTER)}>
      <div className="flex flex-col gap-3 pb-[max(1.4vw,0.9rem)] md:flex-row md:items-end md:justify-between md:gap-12">
        <motion.p {...rise(0.5)} className="font-display text-[clamp(1.35rem,2.3vw,2.4rem)] font-medium leading-none tracking-[-0.02em] text-fg">
          {HERO.role}
        </motion.p>
        <motion.p {...rise(0.6)} className="max-w-[25rem] text-[16px] leading-[1.5] text-muted md:text-[18px] [text-wrap:pretty]">
          {HERO.blurb}
        </motion.p>
      </div>

      <h1 className="font-display tracking-[-0.035em] text-fg">
        <span className="sr-only">
          {HERO.name}, {HERO.role}
        </span>
        <span aria-hidden>
          <FitLine text={HERO.name} show={go} delay={0.12} weight={620} />
        </span>
      </h1>
    </section>
  )
}
