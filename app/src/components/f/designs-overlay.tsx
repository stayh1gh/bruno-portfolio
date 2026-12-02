import { useEffect } from 'react'
import { motion } from 'motion/react'
import { DESIGNS } from '@/data'
import { closeOverlay, onOverlayHistory, useOverlayOpen } from '@/lib/overlays'
import { Overlay } from '../overlay'
import { EXPO } from './option'

/**
 * Designs, on a glass card floating over the stars like an open project. Inside (after
 * shaahid.in/designs): a centred title and one line, then the images in a three-column masonry grid
 * with tight gaps and rounded tiles. Hovering a tile shows its title.
 * Opened from the "designs" planet; Esc, Close, a click outside and the back button close it.
 */
export function DesignsOverlay() {
  const open = useOverlayOpen('designs')
  useEffect(onOverlayHistory, [])
  return (
    <Overlay open={open} label="Designs" onClose={() => closeOverlay()} floating>
      {() => <DesignsContent />}
    </Overlay>
  )
}

function DesignsContent() {
  return (
    <div className="mx-auto max-w-[92rem] pb-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.1, ease: EXPO }}
        className="mx-auto max-w-[34rem] text-center"
      >
        <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-normal leading-none tracking-[-0.035em] text-fg">Designs</h2>
        {/* TODO(Bruno): your own line here. */}
        <p className="mt-4 text-[16px] leading-[1.6] text-muted md:text-[17px]">Screens, explorations and side projects that didn’t get a case study.</p>
      </motion.div>

      <div className="mt-12 columns-1 gap-2.5 sm:columns-2 md:mt-16 lg:columns-3">
        {DESIGNS.map((d, i) => (
          <motion.figure
            key={d.src}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.2 + i * 0.05, ease: EXPO }}
            className="group/tile relative mb-2.5 break-inside-avoid overflow-hidden rounded-[12px] border border-line bg-card"
          >
            <img
              src={d.src}
              alt={d.title}
              loading="lazy"
              className="block w-full transition-transform duration-[1.2s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/tile:scale-[1.03]"
            />
            <figcaption className="pointer-events-none absolute bottom-3 left-3 translate-y-1 rounded-full bg-bg/80 px-3 py-1.5 text-[13px] text-fg opacity-0 backdrop-blur-md transition-[opacity,translate] duration-500 group-hover/tile:translate-y-0 group-hover/tile:opacity-100">
              {d.title}
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </div>
  )
}
