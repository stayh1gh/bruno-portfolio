import { motion } from 'motion/react'
import { FEATURED } from '@/data'
import { cn } from '@/lib/utils'
import { Orbit } from './orbit'
import { EXPO, GUTTER } from './option'

/**
 * Third section: the main projects, circling on the orbit (orbit.tsx) under a big heading.
 */
export function Projects() {
  return (
    <section id="work" aria-label="Featured work" className="scroll-mt-10 pb-[12vh] pt-[10vh]">
      <div className={cn('flex items-end justify-between gap-8', GUTTER)}>
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-10% 0px' }}
          transition={{ duration: 0.9, ease: EXPO }}
          className="font-display text-[clamp(2.4rem,6.4vw,6rem)] font-medium leading-[0.95] tracking-[-0.035em] text-fg"
        >
          Featured work
        </motion.h2>
        <p className="pb-[0.6vw] text-[15px] tabular-nums text-subtle">{String(FEATURED.length).padStart(2, '0')} projects</p>
      </div>
      <div className="mt-[1vh]">
        <Orbit />
      </div>
    </section>
  )
}
