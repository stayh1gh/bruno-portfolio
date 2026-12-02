import { useRef } from 'react'
import { motion, useInView } from 'motion/react'
import { cn } from '@/lib/utils'
import { useOpenProject } from '@/lib/project-open'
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
  const open = useOpenProject()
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
          active={shown && !open}
          cardClass={CARD_F}
          gap={40}
          inset={48}
          render={(p, i) => (
            // The cards slide in from the right and fade in, one after another, when the row first shows.
            // When a project opens, the others part around it: each slides off its own side and fades
            // near the edge; on close they glide back in once the card is on its way home.
            <motion.div
              className="size-full"
              initial={{ opacity: 0, x: 160 }}
              animate={
                !shown
                  ? undefined
                  : open && open.phase !== 'closing' && open.slug !== p.slug
                    ? { opacity: 0, x: (open.sides[p.slug] ?? 1) * window.innerWidth * 0.9 }
                    : { opacity: 1, x: 0 }
              }
              transition={
                !open
                  ? { duration: 1.2, ease: EXPO, delay: 0.15 + (i % 4) * 0.12 }
                  : open.phase === 'closing'
                    ? { duration: 1.1, ease: EXPO, delay: 0.75 }
                    : { duration: 1, ease: [0.6, 0, 0.4, 1], opacity: { duration: 0.6, delay: 0.35 } }
              }
            >
              <ProjectCardF project={p} index={i} />
            </motion.div>
          )}
        />
      </div>
    </section>
  )
}
