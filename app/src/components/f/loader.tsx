import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { EXPO } from './option'

/**
 * The intro: one dot in the middle of a dark screen, counting to 100. When it gets there the dot
 * lets go (the star field bursts out of that same point, see dot-field.tsx) and the page appears.
 *
 * It waits for the fonts, so the giant headline is measured with the right typeface, and it is
 * short: about 1.5s the first time, a blink on later visits in the same tab.
 */
export function Loader({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0)
  const [gone, setGone] = useState(false)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
    const seen = sessionStorage.getItem('intro-seen') === '1'
    const span = seen ? 450 : 1500
    const t0 = performance.now()
    let fonts = false
    // Ask for the display face by name: `fonts.ready` alone can resolve before it has been requested.
    Promise.all([document.fonts.load('600 100px "Bricolage Grotesque Variable"', 'Bruno'), document.fonts.ready])
      .then(() => (fonts = true))
      .catch(() => (fonts = true))
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / span)
      // Quick start, slow finish; holds at 99 until the fonts are in (2.5s at most).
      const eased = 1 - Math.pow(1 - t, 3)
      const ready = fonts || now - t0 > 2500
      const value = t >= 1 && ready ? 100 : Math.min(99, Math.round(eased * 100))
      setN(value)
      if (value < 100) raf = requestAnimationFrame(tick)
      else {
        sessionStorage.setItem('intro-seen', '1')
        setGone(true)
        done.current()
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <motion.div
      aria-hidden
      initial={false}
      animate={{ opacity: gone ? 0 : 1 }}
      transition={{ duration: 0.7, ease: EXPO }}
      className="pointer-events-none fixed inset-0 z-[80] grid place-items-center bg-[#06080c]"
      style={{ visibility: gone ? undefined : 'visible' }}
    >
      <div className="relative grid place-items-center">
        <motion.span
          className="block size-[7px] rounded-full bg-fg shadow-[0_0_18px_4px_rgb(219_230_247/0.45)]"
          animate={gone ? { scale: 0, opacity: 0 } : { scale: [1, 1.5, 1] }}
          transition={gone ? { duration: 0.35 } : { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span animate={{ opacity: gone ? 0 : 1 }} transition={{ duration: 0.25 }} className="absolute top-7 font-mono text-[11px] tabular-nums tracking-[0.12em] text-muted">
          {String(n).padStart(3, '0')}
        </motion.span>
      </div>
    </motion.div>
  )
}
