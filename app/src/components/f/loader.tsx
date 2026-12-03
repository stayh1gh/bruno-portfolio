import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { EXPO } from './option'

/**
 * The intro: the "bruno." wordmark in the middle of a dark screen, with a progress bar under it. When it gets there the star field bursts out of the middle (see dot-field.tsx)
 * and the page appears.
 *
 * It waits for the fonts, so the giant headline is measured with the right typeface. About 3.2s
 * the first time, under a second on later visits in the same tab.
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
    const span = seen ? 900 : 3200
    const t0 = performance.now()
    let fonts = false
    // Ask for the display face by name: `fonts.ready` alone can resolve before it has been requested.
    Promise.all([document.fonts.load('700 100px "tosh-a"', 'Bruno'), document.fonts.ready])
      .then(() => (fonts = true))
      .catch(() => (fonts = true))
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / span)
      // A gentle slow finish; holds at 99 until the fonts are in (1.5s past the count at most).
      const eased = 1 - Math.pow(1 - t, 2)
      const ready = fonts || now - t0 > span + 1500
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
      <motion.div animate={{ opacity: gone ? 0 : 1 }} transition={{ duration: 0.25 }} className="flex flex-col items-center">
        {/* The nav's wordmark, same face and size, in at once. */}
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="font-display text-[22px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-fg md:text-[26px]"
        >
          bruno.
        </motion.span>
        <span className="mt-5 block h-[3px] w-[200px] overflow-hidden rounded-full bg-fg/15">
          <span className="block h-full origin-left rounded-full bg-fg" style={{ transform: `scaleX(${n / 100})` }} />
        </span>
      </motion.div>
    </motion.div>
  )
}
