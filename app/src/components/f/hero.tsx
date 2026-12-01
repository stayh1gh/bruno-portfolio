import { motion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { FitLine } from './fit-line'
import { EXPO, GUTTER } from './option'

/**
 * First screen: it takes the whole viewport and is all type. Two giant lines, the name and the
 * role, each sized to run edge to edge, with a short line about the work above them. The letters
 * react to the cursor: heavier near it, lighter away from it.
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
        <motion.p {...rise(0.55)} className="max-w-[27rem] text-[16px] leading-[1.5] text-muted md:text-[18px] [text-wrap:pretty]">
          {HERO.blurb}
        </motion.p>
        <motion.p {...rise(0.65)} className="hidden items-center gap-2 text-[14px] text-subtle md:flex">
          <span className="size-1.5 rounded-full bg-accent" />
          Move the cursor over the letters
        </motion.p>
      </div>

      <h1 className="font-display tracking-[-0.035em] text-fg [font-stretch:82%]">
        <span className="sr-only">
          {HERO.name}, {HERO.role}
        </span>
        <span aria-hidden>
          <FitLine text={HERO.name} show={go} delay={0.12} react weight={560} />
          <FitLine text={HERO.role} show={go} delay={0.22} react weight={560} className="mt-[0.6vw] text-muted" />
        </span>
      </h1>
    </section>
  )
}
