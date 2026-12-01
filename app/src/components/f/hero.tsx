import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'

const HOLD_MS = 3200 // time between swaps
const RISE = [0.16, 1, 0.3, 1] as const // strong ease-out: quick start, long settle
const LEAVE = [0.7, 0, 0.84, 0] as const

// Each phrase sits in a clipped window. Its words rise out of the mask one after another
// (Orvante Agency's "PURE DESIGN" title on MotionSites); on a swap the old phrase slips up and out.
const phraseV = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.11, delayChildren: 0.15 } },
  gone: { y: '-100%', transition: { duration: 0.35, ease: LEAVE } },
}

/**
 * First screen: it takes the whole viewport. At the bottom, one large line in Lexend Deca that
 * changes between "bruno paradas", "design engineer" and "product designer". On load and on every
 * swap the words rise out of a mask, one after another, with a long ease-out; the phrase leaving
 * slips up and out first. One size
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

  const wordV = {
    hidden: reduce ? { opacity: 0 } : { y: '105%' },
    shown: reduce ? { opacity: 1, transition: { duration: 0.6 } } : { y: '0%', transition: { duration: 1, ease: RISE } },
  }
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
        {/* A clipped window, tall enough for descenders. */}
        <span
          aria-hidden
          className="relative block overflow-hidden whitespace-nowrap leading-[1.32]"
          style={{ fontSize: size || undefined, height: '1.32em' }}
        >
          <AnimatePresence initial>
            <motion.span
              key={phrase}
              className="absolute inset-x-0 top-0 block"
              variants={phraseV}
              initial="hidden"
              animate={go ? 'shown' : 'hidden'}
              exit="gone"
            >
              {phrase.split(' ').map((word, i) => (
                <span key={i}>
                  {i > 0 && ' '}
                  <motion.span className="inline-block" variants={wordV}>
                    {word}
                  </motion.span>
                </span>
              ))}
            </motion.span>
          </AnimatePresence>
        </span>
      </h1>
    </section>
  )
}
