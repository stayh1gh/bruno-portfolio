// Which full-screen overlay is open: About (components/f/about-overlay.tsx) or Designs
// (components/f/designs-overlay.tsx). One at a time. Opening one adds a history entry (or replaces
// the current overlay's), so the browser's back button closes it.
import { useSyncExternalStore } from 'react'

export type OverlayName = 'about' | 'designs'

let current: OverlayName | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export function useOverlayOpen(name: OverlayName) {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => current === name,
    () => current === name,
  )
}

export function openOverlay(name: OverlayName) {
  if (current === name) return
  const swap = current !== null
  current = name
  emit()
  if (swap) history.replaceState({ overlay: name }, '', `?${name}`)
  else history.pushState({ overlay: name }, '', `?${name}`)
}

/** `fromHistory` when the back button already left the overlay's entry. */
export function closeOverlay(fromHistory = false) {
  if (!current) return
  current = null
  emit()
  if (!fromHistory && history.state?.overlay) history.back()
}

/** Close on the back button. Call once from any overlay. */
export function onOverlayHistory() {
  const onPop = () => {
    if (!history.state?.overlay) closeOverlay(true)
  }
  window.addEventListener('popstate', onPop)
  return () => window.removeEventListener('popstate', onPop)
}
