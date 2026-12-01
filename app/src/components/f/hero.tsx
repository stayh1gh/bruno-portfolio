import { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { HERO } from '@/data'
import { cn } from '@/lib/utils'
import { EXPO, GUTTER } from './option'

/**
 * First screen: it takes the whole viewport. At the bottom, two large lines in Lexend Deca,
 * "design engineer" / "product designer", one size for both (the longer line fills the width);
 * a short line about the work sits above them (Bruno's Figma, node 153:1994).
 */
export function Hero({ go }: { go: boolean }) {
  const rise = (delay: number) => ({
    initial: false as const,
    animate: go ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 24, filter: 'blur(8px)' },
    transition: { duration: 1, delay, ease: EXPO },
  })

  // One font size for both lines: the longest fills the width.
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

  return (
    <section id="top" aria-label="Intro" className={cn('relative flex h-svh min-h-[32rem] flex-col justify-end pb-[max(1.75rem,3.4vw)]', GUTTER)}>
      <motion.p {...rise(0.45)} className="max-w-[36rem] pb-[max(1.6vw,1rem)] text-[16px] leading-[1.5] text-muted md:text-[18px] [text-wrap:pretty]">
        {HERO.blurb.map((part) => part.t).join('')}
      </motion.p>
      <h1 ref={box} className="relative font-display font-normal tracking-[-0.035em] text-fg">
        <span className="sr-only">{HERO.name}: {HERO.lines.join(', ')}</span>
        {/* Invisible ruler used to size the lines, in a zero-size box so it never widens the page. */}
        <span aria-hidden className="pointer-events-none absolute left-0 top-0 size-0 overflow-hidden">
          <span ref={probe} className="invisible block w-max whitespace-nowrap text-[200px]" />
        </span>
        {HERO.lines.map((line, i) => (
          <motion.span
            key={line}
            aria-hidden
            {...rise(0.15 + i * 0.12)}
            className="block whitespace-nowrap leading-[0.95]"
            style={{ fontSize: size || undefined }}
          >
            {line}
          </motion.span>
        ))}
      </h1>
    </section>
  )
}
