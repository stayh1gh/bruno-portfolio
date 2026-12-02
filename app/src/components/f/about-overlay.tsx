import { useEffect, type RefObject } from 'react'
import { motion } from 'motion/react'
import { ABOUT_LONG } from '@/data'
import { closeAbout, useAboutOpen } from '@/lib/about-open'
import { Overlay } from '../overlay'
import { Timeline } from '../about'
import { EXPO } from './option'

/**
 * About, as an overlay over the page (like the earlier versions): a longer description of me, then
 * my work experience on the timeline that fills as you scroll. Opened from the nav's About link
 * and the "about" planet; Esc, Close, a click outside and the back button close it.
 */
export function AboutOverlay() {
  const open = useAboutOpen()
  useEffect(() => {
    const onPop = () => {
      if (!history.state?.about) closeAbout(true)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  return (
    <Overlay open={open} label="About" onClose={() => closeAbout()}>
      {(scrollRef) => <AboutContent scrollRef={scrollRef} />}
    </Overlay>
  )
}

function AboutContent({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const rise = (i: number) => ({
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, delay: 0.1 + i * 0.07, ease: EXPO },
  })
  return (
    <div className="mx-auto max-w-[64rem] pt-6 md:pt-2">
      <motion.h2 {...rise(0)} className="font-display text-[clamp(2.6rem,6vw,5rem)] font-normal leading-[0.95] tracking-[-0.04em] text-fg">
        About me
      </motion.h2>
      <div className="mt-8 flex max-w-[52rem] flex-col gap-5 md:mt-10">
        {ABOUT_LONG.map((t, i) => (
          <motion.p key={t} {...rise(i + 1)} className="text-[clamp(1.2rem,1.9vw,1.6rem)] leading-[1.45] tracking-[-0.01em] text-fg">
            {t}
          </motion.p>
        ))}
      </div>
      <motion.p {...rise(ABOUT_LONG.length + 1)} className="mt-20 font-mono text-[12px] uppercase tracking-[0.08em] text-subtle md:mt-28">
        Experience
      </motion.p>
      {/* Bottom room so the last job can scroll up to the reading line and light up. */}
      <div className="mt-4 pb-[30vh]">
        <Timeline scrollRef={scrollRef} />
      </div>
    </div>
  )
}
