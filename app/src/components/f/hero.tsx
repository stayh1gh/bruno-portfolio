import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'
import { HeroGame } from './game/hero-game'

const HOLD_MS = 4200 // time between swaps
const CALM = [0.33, 0, 0.2, 1] as const // gentle in and out

// One phrase at a time, the whole line together: it fades out, then the next fades in with a slight
// drift up, slow and quiet like the star field behind it.
const phraseV = {
  hidden: { opacity: 0, y: '0.08em' },
  shown: { opacity: 1, y: '0em', transition: { duration: 1.1, ease: CALM } },
  gone: { opacity: 0, y: '-0.04em', transition: { duration: 0.6, ease: CALM } },
}

/**
 * First screen: it takes the whole viewport. At the bottom, one large line in Lexend Deca that
 * changes between "bruno paradas", "design engineer", "product designer" and "design systems" with a slow crossfade
 * (one phrase out, then the next in, with a slight drift). One size
 * for all (the longest fills the width), so nothing jumps.
 * A short line about the work sits above it (Bruno's Figma, node 153:1994).
 * Behind the text a small ship flies through asteroids; clicking the background hands it to the
 * visitor and the text fades away for the game (game/hero-game.tsx).
 * Reduced motion: just the name.
 */
export function Hero({ go }: { go: boolean }) {
  const reduce = useReducedMotion()
  const rise = (delay: number) => ({
    initial: false as const,
    animate: go ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 24, filter: 'blur(8px)' },
    transition: { duration: 1, delay, ease: EXPO },
  })

  // One font size for every phrase: the longest fills the width.
  const box = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    const p = probe.current
    if (!el || !p) return
    const fit = () => {
      let widest = 0
      for (const line of HERO.lines) {
        p.textContent = line
        widest = Math.max(widest, p.getBoundingClientRect().width)
      }
      if (widest) setSize(Math.floor(((200 * el.clientWidth) / widest) * 100) / 100)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const family = getComputedStyle(p).fontFamily
    document.fonts.load(`400 100px ${family}`, HERO.lines.join(' ')).then(fit).catch(() => {})
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      ro.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [])

  // Cycle the phrases once the page has loaded.
  const [k, setK] = useState(0)
  useEffect(() => {
    if (!go || reduce) return
    const t = window.setInterval(() => setK((i) => (i + 1) % HERO.lines.length), HOLD_MS)
    return () => window.clearInterval(t)
  }, [go, reduce])

  // Scrolling out: the text rises faster than the page and fades, so it leaves through the top
  // of the screen; the blurb goes a little ahead of the big line.
  const section = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  const lineY = useTransform(scrollYProgress, [0, 1], ['0vh', reduce ? '0vh' : '-45vh'])
  const blurbY = useTransform(scrollYProgress, [0, 1], ['0vh', reduce ? '0vh' : '-18vh'])
  const fade = useTransform(scrollYProgress, [0.15, 0.75], [1, reduce ? 1 : 0])

  const phrase = HERO.lines[k]
  return (
    <section ref={section} id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-[max(1.75rem,3.4vw)]', GUTTER)}>
      <HeroGame go={go} />
      {/* Clicks go through the text to the game behind it; it fades out while the game is played. */}
      <motion.div style={{ y: lineY, opacity: fade }} className="game-fade pointer-events-none relative">
        <motion.div style={{ y: blurbY }}>
          <motion.p {...rise(0.45)} className="max-w-[47rem] pb-[max(0.4vw,0.25rem)] text-[17px] leading-[1.5] text-muted md:text-[21px] [text-wrap:balance]">
            {HERO.blurb.map((part) => part.t).join('')}
          </motion.p>
        </motion.div>
        <h1 ref={box} className="relative font-display font-normal tracking-[-0.035em] text-fg">
          <span className="sr-only">{HERO.name}: {HERO.lines.slice(1).join(', ')}</span>
          {/* Invisible ruler used to size the line, in a zero-size box so it never widens the page. */}
          <span aria-hidden className="pointer-events-none absolute left-0 top-0 size-0 overflow-hidden">
            <span ref={probe} className="invisible block w-max whitespace-nowrap text-[200px]" />
          </span>
          {/* A clipped window, tall enough for descenders. */}
          <span
            aria-hidden
            className="pointer-events-none relative block overflow-hidden whitespace-nowrap leading-[1.32]"
            // Pulled up over the empty space above the letters (the window is tall for descenders),
            // so the line sits close under the blurb.
            style={{ fontSize: size || undefined, height: '1.32em', marginTop: '-0.2em' }}
          >
            <AnimatePresence initial mode="wait">
              <motion.span
                key={phrase}
                className="absolute inset-x-0 top-0 block"
                variants={phraseV}
                initial="hidden"
                animate={go ? 'shown' : 'hidden'}
                exit="gone"
              >
                {phrase}
              </motion.span>
            </AnimatePresence>
          </span>
        </h1>
      </motion.div>
    </section>
  )
}
