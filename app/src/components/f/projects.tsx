import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { Drift } from '../work'
import { CARD_F, ProjectCardF } from './project-card'
import { EXPO, GUTTER } from './option'

/**
 * Third section: the main projects, in a carousel that drifts slowly to the left (`Drift`, the
 * row first built for Option E in work.tsx) under a plain heading. Cards: project-card.tsx.
 */
export function Projects() {
  return (
    <section id="work" aria-label="Featured work" className="scroll-mt-10 pb-[12vh] pt-[10vh]">
      <div className={GUTTER}>
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-10% 0px' }}
          transition={{ duration: 0.9, ease: EXPO }}
          className={cn('font-display text-[clamp(2.1rem,3.4vw,3rem)] font-normal leading-[0.95] tracking-[-0.035em] text-fg')}
        >
          Featured work
        </motion.h2>
      </div>
      <div className="mt-6 md:mt-8">
        <Drift cardClass={CARD_F} gap={40} inset={48} render={(p, i) => <ProjectCardF project={p} index={i} />} />
      </div>
    </section>
  )
}
