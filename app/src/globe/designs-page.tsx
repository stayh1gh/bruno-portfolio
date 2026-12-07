import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { DESIGNS } from '@/data'

/**
 * Designs (`#designs`), laid out after shaahid.in/designs: on a dark page of its own over the globe,
 * the floating bar, then a centred title, as big as Work's, and the screenshots edge
 * to edge in a three-column masonry (two on tablets, one on phones) with 16px gaps and rounded
 * tiles; hovering one shows its title. They rise in one after another as the curtain lifts.
 */

const SERIF = "'Marcellus', 'Instrument Serif', Georgia, serif"
const SANS = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const EASE = [0.2, 0.7, 0.2, 1] as const
const BG = '#0c0f20'

export function DesignsPage({ nav, reduce }: { nav: ReactNode; reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  // In behind the curtain: wait for it to lift.
  const rise = (k: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 32 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.9 + k * 0.05, ease: EASE },
  })
  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain outline-none"
      style={{ fontFamily: SANS, background: BG }}
      exit={{ opacity: 1 }} // it goes behind the curtain, not before
      transition={{ duration: 0 }}
    >
      {nav}
      <motion.header {...rise(0)} className="mx-auto mt-[clamp(40px,7vh,80px)] max-w-[34em] px-6 text-center">
        <h1 className="text-[clamp(44px,5vw,72px)] leading-none tracking-[-0.02em] text-[#fafafa]" style={{ fontFamily: SERIF }}>
          Designs
        </h1>
      </motion.header>

      <div className="px-[clamp(12px,1.3vw,24px)] pb-[clamp(64px,10vh,120px)]">
        <ul className="mt-[clamp(40px,7vh,80px)] columns-1 gap-4 sm:columns-2 lg:columns-3">
          {DESIGNS.map((d, i) => (
            <motion.li key={d.src} {...rise(1 + i)} className="group/tile mb-4 break-inside-avoid">
              <figure className="relative overflow-hidden rounded-[14px] bg-[#181c31]">
                <img
                  src={d.src}
                  alt={d.title}
                  loading="lazy"
                  className="block w-full transition-transform duration-[1.2s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/tile:scale-[1.03]"
                />
                <figcaption className="pointer-events-none absolute bottom-3 left-3 translate-y-1 rounded-full bg-[#0c0f20]/75 px-3 py-1.5 text-[13px] text-[#fafafa] opacity-0 backdrop-blur-md transition-[opacity,translate] duration-500 group-hover/tile:translate-y-0 group-hover/tile:opacity-100">
                  {d.title}
                </figcaption>
              </figure>
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.div>
  )
}
