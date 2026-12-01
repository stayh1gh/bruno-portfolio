import { useRef } from 'react'
import { motion, useInView } from 'motion/react'
import { cn } from '@/lib/utils'
import { Drift } from '../work'
import { CARD_F, ProjectCardF } from './project-card'
import { EXPO, GUTTER } from './option'

/**
 * Second section: the main projects, in a carousel that drifts slowly to the left (`Drift`, the
 * row first built for Option E in work.tsx) under a plain heading. Cards: project-card.tsx.
 * Once the row is well into view, the heading and the cards slide in from the right and fade in, one
 * after another, and only then does the row start drifting.
 */
export function Projects() {
  // One trigger for the whole row, so cards that start off screen are already in place when they
  // drift or get dragged in (instead of sliding in late, mid-drag).
  // It waits until the row is well up the screen (its top past 70% of the height), so the entrance
  // plays where the visitor is looking, not at the bottom edge while they're still on the hero.
  const rowRef = useRef<HTMLDivElement>(null)
  const shown = useInView(rowRef, { once: true, margin: '0px 0px -30% 0px' })
  return (
    <section id="work" aria-label="Featured work" className="scroll-mt-10 overflow-x-clip pb-[18vh] pt-[22vh]">
      <div className={GUTTER}>
        <motion.h2
          initial={{ opacity: 0, x: 80 }}
          animate={shown ? { opacity: 1, x: 0 } : undefined}
          transition={{ duration: 1.1, ease: EXPO }}
          className={cn('font-display text-[clamp(2.1rem,3.4vw,3rem)] font-normal leading-[0.95] tracking-[-0.035em] text-fg')}
        >
          Featured work
        </motion.h2>
      </div>
      <div ref={rowRef} className="mt-6 md:mt-8">
        <Drift
          active={shown}
          cardClass={CARD_F}
          gap={40}
          inset={48}
          render={(p, i) => (
            // The cards slide in from the right and fade in, one after another, when the row first shows.
            <motion.div
              className="size-full"
              initial={{ opacity: 0, x: 160 }}
              animate={shown ? { opacity: 1, x: 0 } : undefined}
              transition={{ duration: 1.2, ease: EXPO, delay: 0.15 + (i % 4) * 0.12 }}
            >
              <ProjectCardF project={p} index={i} />
            </motion.div>
          )}
        />
      </div>
    </section>
  )
}
