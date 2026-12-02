import { motion, useReducedMotion } from 'motion/react'
import type { Project } from '@/data'
import { openProject, useOpenProject } from '@/lib/project-open'
import { cn } from '@/lib/utils'
import { CardMedia } from '../work'

/**
 * A featured project in the carousel (Bruno's Figma, node 153:1994): a thin-bordered card with
 * rounded corners, the cover inside it, and a caption row under it with the project's line and
 * year. It floats gently. Hovering shows "View project"; the carousel dims the other cards (index.css, .drift-row).
 * Clicking opens the project in place (project-view.tsx).
 */
export const CARD_F = 'w-[84vw] max-w-[26rem] sm:w-[62vw] sm:max-w-none lg:w-[57vw] lg:max-w-[64rem]'

export function ProjectCardF({ project, index }: { project: Project; index: number }) {
  const reduce = useReducedMotion()
  const Wrapper = project.href ? 'a' : 'div'
  // While this project is open, the card's cover is the floating panel: the cover here is hidden
  // (swapped instantly, so there is never two), and its frame and caption fade out.
  const picked = useOpenProject()?.slug === project.slug
  return (
    <motion.div
      animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, index % 2 ? -0.5 : 0.5, 0] }}
      transition={{ duration: 6.5 + (index % 3) * 1.1, repeat: Infinity, ease: 'easeInOut', delay: -index * 1.7 }}
    >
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
        data-cursor="link"
        className={cn(
          'group/card block rounded-xl border border-line bg-card/60 p-3 outline-none transition-[color,border-color,background-color,opacity] duration-500 hover:border-fg/20 focus-visible:ring-2 focus-visible:ring-accent-2/60 md:p-4',
          picked && 'border-transparent bg-transparent [&>span]:opacity-0',
        )}
      >
        <div data-project-cover={project.slug} className={cn('relative aspect-[786/484] overflow-hidden rounded-xl bg-card', picked && 'invisible')}>
          <CardMedia media={project.media} label={project.client} active />
          <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="flex translate-y-2 items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-[15px] font-medium text-bg opacity-0 shadow-[0_10px_40px_rgb(0_0_0/0.45)] transition-[opacity,translate] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-visible/card:translate-y-0 group-focus-visible/card:opacity-100">
              {project.href ? 'View project' : 'Coming soon'}
              {project.href && (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                  <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          </span>
        </div>
        <span className="flex items-baseline justify-between gap-6 px-1 pt-3 text-[15px] font-medium transition-opacity duration-500 md:pt-3.5 md:text-[16px]">
          <span className="min-w-0 truncate text-white">{project.line}</span>
          {project.year && <span className="shrink-0 tabular-nums text-white">{project.year}</span>}
        </span>
      </Wrapper>
    </motion.div>
  )
}
