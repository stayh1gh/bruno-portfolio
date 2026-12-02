// Whether the About overlay is open (components/f/about-overlay.tsx). The nav's About link and the
// "about" planet open it. Opening adds a history entry, so the browser's back button closes it.
import { useSyncExternalStore } from 'react'

let open = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export function useAboutOpen() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => open,
    () => open,
  )
}

export function openAbout() {
  if (open) return
  open = true
  emit()
  history.pushState({ about: true }, '', '?about')
}

/** `fromHistory` when the back button already left the About entry. */
export function closeAbout(fromHistory = false) {
  if (!open) return
  open = false
  emit()
  if (!fromHistory && history.state?.about) history.back()
}
