import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { motion, useInView } from 'motion/react'
import { FEATURED, type Project } from '@/data'
import { CardMedia } from '@/components/work'
import { rectOf, type Rect } from './case-page'

/**
 * Work, right after the globe: "Selected work" in Marcellus, centred, then four projects in one
 * centred column as dark tiles: the cover inset in the tile, the project's line under it, and on
 * hover a round arrow button at the right of the line. All the projects are on the Work page
 * (`#work`), linked under the column.
 */

const SERIF = "'Marcellus', 'Instrument Serif', Georgia, serif"
const SANS = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"

/** The four on the home page, in this order. */
const HOME_SLUGS = ['chomp', 'reflections', 'frete-com', 'jusbrasil']
const PROJECTS = HOME_SLUGS.map((s) => FEATURED.find((p) => p.slug === s)).filter((p): p is Project => !!p)
/** The column's width (with its side padding); globe-page.tsx places the planet past it. */
export const HOME_WORK_WIDTH = 880

/**
 * The section's title and grid. `root` is the box it scrolls in. Once `play` turns on, the cards
 * deal in: each slides in from the left, a little tilted, like a card thrown onto a table, and
 * settles with a small bounce; the ones on screen go one after another, left to right, the rest as
 * they scroll in. `leaving` (scrolling on, out of the section) sweeps them out to the right, one
 * after another, ready to deal in again on the way back. Turning `play` off puts them back at once.
 */
export function WorkGrid({
  onOpen,
  picked,
  reduce,
  root,
  play = true,
  leaving = false,
}: {
  onOpen: (slug: string, from: Rect) => void
  picked?: string | null
  reduce: boolean
  root?: RefObject<HTMLElement | null>
  play?: boolean
  leaving?: boolean
}) {
  // When dealing starts (noted in the same render, so the cards see it at once): the cards already
  // in view then deal in order, later ones as they scroll in.
  const active = play && !leaving
  const [was, setWas] = useState(false)
  const [since, setSince] = useState(0)
  if (active !== was) {
    setWas(active)
    if (active) setSince(performance.now())
  }
  return (
    <div data-work-home className="mx-auto w-full px-[clamp(20px,5vw,64px)]" style={{ fontFamily: SANS, maxWidth: HOME_WORK_WIDTH }}>
      {/* The title comes with the section (riding up under the globe); the cards deal in after. */}
      <h2
        className="text-center text-[clamp(44px,5vw,72px)] leading-none tracking-[-0.02em] text-[#fafafa]"
        style={{ fontFamily: SERIF }}
      >
        Selected work
      </h2>
      <ul className="mt-[clamp(32px,5vh,56px)] grid gap-[clamp(24px,3vw,40px)]">
        {PROJECTS.map((p, i) => (
          <Deal key={p.slug} i={i} play={play} leaving={leaving} since={since} root={root} reduce={reduce}>
            <WorkTile project={p} picked={picked === p.slug} onOpen={onOpen} />
          </Deal>
        ))}
      </ul>
      <div className="mt-[clamp(32px,5vh,48px)] flex justify-center">
        <a
          href="#work"
          className="group/all flex h-11 items-center gap-2 rounded-full border border-white/[0.14] px-5 text-[15px] font-medium text-[#fafafa] transition-colors hover:bg-white/[0.08]"
        >
          See all work
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden className="transition-transform duration-300 group-hover/all:translate-x-0.5">
            <path d="M5.5 3.5L9 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </div>
  )
}

/** One card dealt in from the left and swept out to the right (see `WorkGrid`). */
function Deal({
  i,
  play,
  leaving,
  since,
  root,
  reduce,
  children,
}: {
  i: number
  play: boolean
  leaving: boolean
  since: number
  root?: RefObject<HTMLElement | null>
  reduce: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLLIElement>(null)
  const inView = useInView(ref, { root, margin: '0px 0px -6% 0px' })
  const [delay, setDelay] = useState<number | null>(null) // null: not dealt (waiting at the left)
  useEffect(() => {
    if (!play) return setDelay(null)
    if (leaving || !inView || delay !== null) return
    setDelay(performance.now() - since < 200 ? 0.12 + i * 0.11 : 0)
  }, [play, leaving, inView, since, i, delay])
  const dealt = delay !== null || reduce
  const out = leaving && delay !== null && !reduce
  const spring = { type: 'spring' as const, stiffness: 190, damping: 15, mass: 0.9, delay: delay ?? 0 }
  return (
    <motion.li
      ref={ref}
      initial={false}
      animate={
        out
          ? { opacity: 0, x: '100vw', rotate: 6 }
          : dealt
            ? { opacity: 1, x: 0, rotate: 0 }
            : { opacity: 0, x: -260, rotate: -5 }
      }
      transition={
        out
          ? {
              // A quick sweep off to the right, picking up speed; the ones on screen in turn.
              x: { duration: 0.55, delay: inView ? i * 0.06 : 0, ease: [0.4, 0, 0.7, 0.2] },
              rotate: { duration: 0.55, delay: inView ? i * 0.06 : 0, ease: [0.4, 0, 0.7, 0.2] },
              opacity: { duration: 0.25, delay: (inView ? i * 0.06 : 0) + 0.3 },
            }
          : !dealt || reduce
            ? { duration: 0 }
            : { x: spring, rotate: spring, opacity: { duration: 0.35, delay: delay ?? 0, ease: 'easeOut' } }
      }
      // Gone off the page: back to the left, waiting to be dealt in again.
      onAnimationComplete={() => out && setDelay(null)}
      style={{ transformOrigin: '20% 100%' }}
    >
      {children}
    </motion.li>
  )
}

/** A project as a dark tile: the cover inset (its film plays on its own while on screen), the line under it. */
export function WorkTile({ project, picked, onOpen }: { project: Project; picked: boolean; onOpen: (slug: string, from: Rect) => void }) {
  return (
    <a
      href={`#work/${project.slug}`}
      aria-label={`${project.client}: ${project.line}`}
      onClick={(e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        const cover = e.currentTarget.querySelector('[data-work-cover]')
        if (cover) onOpen(project.slug, rectOf(cover))
      }}
      className="group/card block rounded-[18px] border border-white/[0.06] bg-[#181c31] p-2 shadow-[0_8px_24px_-14px_rgba(0,0,0,0.35)] transition-colors duration-300 outline-none hover:border-white/[0.14] hover:bg-[#1f2440] focus-visible:ring-2 focus-visible:ring-[#2d9cdb]/60"
    >
      <div
        data-work-cover={project.slug}
        className="relative aspect-[786/484] overflow-hidden rounded-[12px] bg-[#0c0f20]"
        // Inline, so the case page can show it again for its cross-fade before it lets go.
        style={{ visibility: picked ? 'hidden' : undefined }}
      >
        {project.media.kind === 'soon' ? (
          <div className="grid size-full place-items-center">
            <span className="text-[clamp(20px,2vw,28px)] text-[#8a93a8]" style={{ fontFamily: SERIF }}>
              Coming soon
            </span>
          </div>
        ) : (
          <CardMedia media={project.media} label={project.client} active />
        )}
      </div>
      <div className="flex min-h-[54px] items-center justify-between gap-4 px-[10px] pt-3 pb-2">
        <h3 className="text-[clamp(16px,1.4vw,19px)] leading-[1.3] font-medium tracking-[-0.01em] text-[#fafafa]">{project.line}</h3>
        {/* The arrow button: in on hover (and keyboard focus), nudging in from the left; always there on touch. */}
        <span
          aria-hidden
          className="grid size-[34px] shrink-0 -translate-x-1 place-items-center rounded-full bg-white/[0.08] text-[#fafafa] opacity-0 transition-[opacity,transform,background-color] duration-300 group-hover/card:translate-x-0 group-hover/card:opacity-100 group-focus-visible/card:translate-x-0 group-focus-visible/card:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100 group-active/card:bg-white/[0.16]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5.5 3.5L9 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
    </a>
  )
}
