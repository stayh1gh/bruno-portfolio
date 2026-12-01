import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'

const HOLD_MS = 3400 // how long each phrase stays

/**
 * First screen: it takes the whole viewport. At the bottom, one large line in Lexend Deca that
 * changes between "bruno paradas", "design engineer" and "product designer" with a roll: the phrase
 * in view is pushed up and out while the next rolls up from below, all letters together. One size
 * for all (the longest fills the width), so nothing jumps.
 * A short line about the work sits above it (Bruno's Figma, node 153:1994).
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

  const phrase = HERO.lines[k]
  return (
    <section id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-[max(1.75rem,3.4vw)]', GUTTER)}>
      <motion.p {...rise(0.45)} className="max-w-[36rem] pb-[max(1.6vw,1rem)] text-[16px] leading-[1.5] text-muted md:text-[18px] [text-wrap:pretty]">
        {HERO.blurb.map((part) => part.t).join('')}
      </motion.p>
      <h1 ref={box} className="relative font-display font-normal tracking-[-0.035em] text-fg">
        <span className="sr-only">{HERO.name}: {HERO.lines.slice(1).join(', ')}</span>
        {/* Invisible ruler used to size the line, in a zero-size box so it never widens the page. */}
        <span aria-hidden className="pointer-events-none absolute left-0 top-0 size-0 overflow-hidden">
          <span ref={probe} className="invisible block w-max whitespace-nowrap text-[200px]" />
        </span>
        {/* A clipped window, tall enough for descenders: the phrase in view is pushed up and out
            while the next one rolls up from below into its place, all letters together. */}
        <motion.span
          aria-hidden
          {...rise(0.15)}
          className="relative block overflow-hidden whitespace-nowrap leading-[1.12]"
          style={{ fontSize: size || undefined, height: '1.12em' }}
        >
          <AnimatePresence initial={false}>
            <motion.span
              key={phrase}
              className="absolute inset-x-0 top-0 block"
              initial={{ y: '100%' }}
              animate={{ y: '0%', transition: { duration: 0.85, ease: [0.76, 0, 0.24, 1] } }}
              exit={{ y: '-100%', transition: { duration: 0.85, ease: [0.76, 0, 0.24, 1] } }}
            >
              {phrase}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </h1>
    </section>
  )
}
