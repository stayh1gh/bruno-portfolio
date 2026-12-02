import { useEffect, useLayoutEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { EXPO } from './option'

type Props = {
  text: string
  /** Rise into view (from behind its own baseline) once this is true. */
  show: boolean
  delay?: number
  /** The letters grow heavier near the cursor and lighter away from it. */
  react?: boolean
  /** Resting font weight. */
  weight?: number
  /** The weights the face actually has; the cursor effect snaps to these. */
  weights?: number[]
  className?: string
}

/**
 * One line of display type sized to fill the width of its container exactly, whatever the screen.
 * It measures the text at a known size and scales the font to fit; it re-fits on resize and once
 * the web font has loaded.
 *
 * With `react`, each letter's weight follows the cursor, stepping between the weights the face
 * has (`weights`). Every letter keeps the box it had at rest, so the line never reflows while the
 * weights change.
 */
export function FitLine({ text, show, delay = 0, react = false, weight = 700, weights = [400, 700], className }: Props) {
  const reduce = useReducedMotion()
  const outer = useRef<HTMLSpanElement>(null)
  const inner = useRef<HTMLSpanElement>(null)
  const letters = useRef<(HTMLSpanElement | null)[]>([])

  useLayoutEffect(() => {
    const o = outer.current
    const el = inner.current
    if (!o || !el) return
    const fit = () => {
      for (const l of letters.current) if (l) l.style.width = ''
      // Letter widths do not scale exactly with size (the face adjusts its shapes for small and
      // large sizes), so measure, correct, and measure again until it settles.
      let size = 200
      for (let i = 0; i < 4; i++) {
        el.style.fontSize = `${size}px`
        const w = el.getBoundingClientRect().width
        if (!w) return
        const next = (size * o.clientWidth) / w
        if (Math.abs(next - size) < 0.25) break
        size = next
      }
      el.style.fontSize = `${Math.floor(size * 100) / 100}px`
      if (react) for (const l of letters.current) if (l) l.style.width = `${l.getBoundingClientRect().width}px`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(o)
    // Web fonts load lazily, so `fonts.ready` can resolve before the display face is in: ask for
    // it by name, and re-fit whenever any font finishes loading.
    const family = getComputedStyle(el).fontFamily
    document.fonts.load(`600 100px ${family}`, text).then(fit).catch(() => {})
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      ro.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [text, react])

  useEffect(() => {
    if (!react || reduce) return
    const pointer = { x: 0, y: 0, on: false }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.on = true
    }
    const onLeave = () => (pointer.on = false)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    const now = letters.current.map(() => weight)
    let raf = 0
    let last = performance.now()
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      const reach = window.innerWidth * 0.17
      const k = 1 - Math.pow(0.004, dt)
      letters.current.forEach((l, i) => {
        if (!l) return
        let target = weight
        if (pointer.on) {
          const r = l.getBoundingClientRect()
          const d = Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2))
          // Heavy under the cursor, light far from it.
          const lo = Math.min(...weights)
          const hi = Math.max(...weights)
          target = lo + (hi - lo) * Math.exp(-(d * d) / (2 * reach * reach))
        }
        now[i] += (target - now[i]) * k
        // Snap to a weight the face has, so the browser never fakes one.
        const w = weights.reduce((a, b) => (Math.abs(b - now[i]) < Math.abs(a - now[i]) ? b : a))
        l.style.fontWeight = String(w)
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [react, reduce, weight, weights, text])

  return (
    // The padding gives descenders room inside the clip; the negative margin takes it back.
    <span ref={outer} className={cn('-mb-[0.32em] block overflow-hidden pb-[0.5em] pt-[0.02em]', className)}>
      <motion.span
        ref={inner}
        initial={false}
        animate={{ y: show || reduce ? '0%' : '112%' }}
        transition={{ duration: 1.25, delay, ease: EXPO }}
        className="inline-block whitespace-nowrap leading-[0.84] will-change-transform"
        style={{ fontWeight: weight }}
      >
        {react
          ? [...text].map((ch, i) => (
              <span
                key={i}
                ref={(el) => {
                  letters.current[i] = el
                }}
                className="inline-block text-center"
              >
                {ch === ' ' ? ' ' : ch}
              </span>
            ))
          : text}
      </motion.span>
    </span>
  )
}
