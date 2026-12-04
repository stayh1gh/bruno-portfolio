import { useRef, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'motion/react'
import type { Project } from '@/data'
import { openProject, useOpenProject } from '@/lib/project-open'
import { cn } from '@/lib/utils'
import { CardMedia } from '../work'

/**
 * A featured project in the carousel (Bruno's Figma, node 153:1994): a thin-bordered card with
 * rounded corners, the cover inside it, and a caption row under it with the project's line and
 * year. A video cover plays only while the card is hovered. Hovering shows a "View project" pill that follows the pointer over the cover
 * (it stands in for the cursor there; frosted and see-through like the hero's "Click to take over" pill, tinted dark so it reads on
 * light covers); the carousel dims the other cards (index.css, .drift-row).
 * Clicking opens the project in place (project-view.tsx).
 */
export const CARD_F = 'w-[84vw] max-w-[26rem] sm:w-[62vw] sm:max-w-none lg:w-[57vw] lg:max-w-[64rem]'

export function ProjectCardF({ project }: { project: Project }) {
  const [hovered, setHovered] = useState(false)
  const Wrapper = project.href ? 'a' : 'div'
  // While this project is open, the card's cover is the floating panel: the cover here is hidden
  // (swapped instantly, so there is never two), and its frame and caption fade out.
  const picked = useOpenProject()?.slug === project.slug
  // The pill trails the pointer a touch (a soft spring); it starts in the middle for keyboard focus.
  const coverRef = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 380, damping: 32, mass: 0.5 })
  const sy = useSpring(py, { stiffness: 380, damping: 32, mass: 0.5 })
  const follow = (e: React.PointerEvent, jump = false) => {
    const r = coverRef.current?.getBoundingClientRect()
    if (!r) return
    px.set(e.clientX - r.left)
    py.set(e.clientY - r.top)
    if (jump) {
      sx.jump(e.clientX - r.left)
      sy.jump(e.clientY - r.top)
    }
  }
  const centre = () => {
    const el = coverRef.current
    if (!el) return
    for (const [m, s, v] of [[px, sx, el.offsetWidth / 2], [py, sy, el.offsetHeight / 2]] as const) {
      m.set(v)
      s.jump(v)
    }
  }
  return (
    <div>
      <Wrapper
        {...(project.href
          ? {
              href: project.href,
              onClick: (e: React.MouseEvent) => {
                // A plain click opens the project in place; cmd/ctrl-click still opens a new tab.
                if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                e.preventDefault()
                openProject(project.slug)
              },
            }
          : {})}
        aria-label={`${project.client}: ${project.line}`}
        onFocus={() => {
          centre()
          setHovered(true)
        }}
        onBlur={() => setHovered(false)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        data-cursor="link"
        className={cn(
          'group/card block rounded-xl border border-line bg-card/60 p-3 outline-none transition-[color,border-color,background-color,opacity] duration-500 hover:border-fg/20 focus-visible:ring-2 focus-visible:ring-accent-2/60 md:p-4',
          picked && 'border-transparent bg-transparent [&>span]:opacity-0',
        )}
      >
        <div
          ref={coverRef}
          data-project-cover={project.slug}
          data-cursor="hide"
          onPointerEnter={(e) => e.pointerType === 'mouse' && follow(e, true)}
          onPointerMove={(e) => e.pointerType === 'mouse' && follow(e)}
          className={cn('relative aspect-[786/484] overflow-hidden rounded-xl bg-card', picked && 'invisible')}
        >
          <CardMedia media={project.media} label={project.client} active hovered={hovered} />
          <motion.span aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ x: sx, y: sy }}>
            <span className="flex -translate-x-1/2 -translate-y-1/2 scale-90 items-center gap-2 whitespace-nowrap rounded-full border border-[rgb(232_238_248/0.4)] bg-[rgb(6_8_12/0.38)] px-5 py-2.5 text-[15px] font-medium text-fg opacity-0 shadow-[0_2px_12px_rgb(0_0_0/0.25)] backdrop-blur-[8px] transition-[opacity,scale] duration-300 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-100 group-hover/card:opacity-100 group-focus-visible/card:scale-100 group-focus-visible/card:opacity-100">
              {project.href ? 'View project' : 'Coming soon'}
              {project.href && (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                  <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          </motion.span>
        </div>
        <span className="flex items-baseline justify-between gap-6 px-1 pt-3 text-[15px] font-medium transition-opacity duration-500 md:pt-3.5 md:text-[16px]">
          <span className="min-w-0 truncate text-white">{project.line}</span>
          {project.year && <span className="shrink-0 tabular-nums text-white">{project.year}</span>}
        </span>
      </Wrapper>
    </div>
  )
}
