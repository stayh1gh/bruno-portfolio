// Shareable addresses: `?project=<slug>` opens that project's panel, `?about` and `?designs` open their
// overlays. Called once, after the loader. The address is first reset to the plain page so that the
// back button, after opening, lands on the page itself.
import { FEATURED } from '@/data'
import { openOverlay } from './overlays'
import { openProject } from './project-open'

export function openFromUrl() {
  const q = new URLSearchParams(location.search)
  const project = q.get('project')
  const overlay = q.has('about') ? 'about' : q.has('designs') ? 'designs' : null
  if (!project && !overlay) return
  history.replaceState(null, '', location.pathname + location.hash)
  if (overlay) {
    openOverlay(overlay)
    return
  }
  if (!project || !FEATURED.some((p) => p.slug === project && p.href)) return
  // Bring the carousel into view so the card has a place to lift off from, then open it.
  document.getElementById('work')?.scrollIntoView({ block: 'center' })
  setTimeout(() => openProject(project), 1000)
}
