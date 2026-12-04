import { useState } from 'react'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { CONTACT_EMAIL } from '@/data'
import { cn } from '@/lib/utils'
import { Button, Glare } from '../ui/button'
import { TextRoll } from '../fx/text-roll'
import { Magnetic } from '../fx/magnetic'
import { EXPO, GUTTER } from './option'
import { openOverlay } from '@/lib/overlays'

/**
 * Top bar: the wordmark, two in-page links and the contact button. (The sound control sits in the
 * bottom-left corner: sound-toggle.tsx, mounted in App.)
 * It appears with the page. It has no background, so instead of sitting on top of the content it
 * slides away while you scroll down and comes back as soon as you scroll up.
 */
export function NavF({ go }: { go: boolean }) {
  const { scrollY } = useScroll()
  const [hidden, setHidden] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => {
    const before = scrollY.getPrevious() ?? 0
    if (y < 120) setHidden(false)
    else if (Math.abs(y - before) > 4) setHidden(y > before)
  })
  const link = 'group/roll flex h-9 items-center rounded-full px-3 text-[15px] text-muted outline-none transition-colors duration-300 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent-2/60 md:px-4 md:text-base'
  return (
    <motion.header
      initial={false}
      animate={!go ? { opacity: 0, y: -12 } : hidden ? { opacity: 0, y: '-100%' } : { opacity: 1, y: 0 }}
      transition={{ duration: go && !hidden ? 0.7 : 0.5, delay: go && scrollY.get() < 120 && !hidden ? 0.15 : 0, ease: EXPO }}
      // Keyboard focus brings it back.
      onFocusCapture={() => setHidden(false)}
      className="game-fade fixed inset-x-0 top-0 z-50"
    >
      <div className={cn('flex h-[68px] items-center justify-between md:h-[80px]', GUTTER)}>
        <a href="#top" className="group/roll rounded font-display text-[22px] font-semibold tracking-[-0.03em] outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60 md:text-[26px]">
          <TextRoll>bruno.</TextRoll>
        </a>
        <nav aria-label="Main" className="flex items-center gap-0.5 md:gap-1.5">
          <a href="#work" className={link}>
            <TextRoll>Work</TextRoll>
          </a>
          <a
            href="?about"
            onClick={(e) => {
              e.preventDefault()
              openOverlay('about')
            }}
            className={cn(link, 'max-sm:hidden')}
          >
            <TextRoll>About</TextRoll>
          </a>
          <Magnetic className="ml-1.5 inline-flex md:ml-2">
            <Button asChild size="sm">
              <a href={`mailto:${CONTACT_EMAIL}`}>
                <Glare />
                <TextRoll className="relative">Let’s talk</TextRoll>
              </a>
            </Button>
          </Magnetic>
        </nav>
      </div>
    </motion.header>
  )
}
