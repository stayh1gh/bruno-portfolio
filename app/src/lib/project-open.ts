// Which project is open, shared by the carousel (cards slide away, the picked one hides) and the
// floating project view (the picked card grows into a page). After Shelf Hero on MotionSites.
//
// `opening` → the card is travelling and growing; `open` → it is a page; `closing` → it is
// shrinking back into its slot. `rect` is where the card sat, and `sides` says which way each other
// card leaves (-1 left, 1 right) so the row parts around the one picked.
import { useSyncExternalStore } from 'react'

export type Rect = { top: number; left: number; width: number; height: number }
export type OpenState = {
  slug: string
  rect: Rect
  sides: Record<string, -1 | 1>
  phase: 'opening' | 'open' | 'closing'
} | null

let state: OpenState = null
const subs = new Set<() => void>()
const set = (next: OpenState) => {
  state = next
  subs.forEach((f) => f())
}

export const getOpen = () => state
export function useOpenProject() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    getOpen,
    getOpen,
  )
}

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/** Where the card for `slug` sits right now (its cover box), or null if it is not on the page. */
export function cardRect(slug: string): Rect | null {
  // (The carousel's invisible height-keeper card is aria-hidden; skip it.)
  const el = document.querySelector(`li:not([aria-hidden]) [data-project-cover="${slug}"]`)
  return el ? rectOf(el) : null
}

export function openProject(slug: string) {
  if (state) return
  const rect = cardRect(slug)
  if (!rect) return
  const mid = rect.left + rect.width / 2
  const sides: Record<string, -1 | 1> = {}
  document.querySelectorAll<HTMLElement>('li:not([aria-hidden]) [data-project-cover]').forEach((el) => {
    const s = el.dataset.projectCover!
    if (s === slug) return
    const r = el.getBoundingClientRect()
    sides[s] = r.left + r.width / 2 < mid ? -1 : 1
  })
  set({ slug, rect, sides, phase: 'opening' })
  history.pushState({ project: slug }, '', `?project=${slug}`)
}

export function settleOpen() {
  if (state?.phase === 'opening') set({ ...state, phase: 'open' })
}

/** Start closing. `fromHistory` when the browser's back button already left the project's URL. */
export function closeProject(fromHistory = false) {
  if (!state || state.phase === 'closing') return
  set({ ...state, rect: cardRect(state.slug) ?? state.rect, phase: 'closing' })
  if (!fromHistory && history.state?.project) history.back()
}

export function finishClose() {
  if (state?.phase === 'closing') set(null)
}
