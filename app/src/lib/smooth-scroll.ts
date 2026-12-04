// Smooth, eased page scrolling (Lenis), like kenjilambert.com. The page keeps the real
// window scroll, so Motion's useScroll and sticky sections work unchanged.
// Off for visitors who ask for reduced motion.
//
// Section paging: with a mouse or trackpad, one scroll gesture (or ↓ / ↑, Page Down / Up, Space)
// moves the page straight to the next or previous section, centred in the window. A section much
// taller than the window is paged through a window at a time. Touch screens scroll freely.
import Lenis, { type VirtualScrollData } from 'lenis'
import 'lenis/dist/lenis.css'

let lenis: Lenis | null = null

/** The sections the page stops at, in order. */
const SECTIONS = ['#top', '#work', '#about', '#links', '#contact']
const PAGE_DURATION = 1.1 // seconds per move
const GESTURE_GAP = 220 // ms of quiet wheel before a new gesture counts (trackpad inertia keeps firing)
const TALL = 1.2 // a section up to this many windows tall is centred; taller ones are paged through

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

let moving = false
let lastWheel = 0
let wheelUsed = true // whether the current wheel gesture already moved the page

const finePointer = () => window.matchMedia('(pointer: fine)').matches

/** Every scroll position the page can rest at, smallest first. */
function stops(): number[] {
  const vh = window.innerHeight
  const max = document.documentElement.scrollHeight - vh
  const clamp = (y: number) => Math.round(Math.min(max, Math.max(0, y)))
  const out: number[] = []
  for (const sel of SECTIONS) {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) continue
    const top = el.getBoundingClientRect().top + window.scrollY
    const h = el.offsetHeight
    if (h <= vh * TALL) out.push(clamp(top - (vh - h) / 2))
    else {
      const end = top + h - vh
      for (let y = top; y < end; y += vh * 0.85) out.push(clamp(y))
      out.push(clamp(end))
    }
  }
  return [...new Set(out)].sort((a, b) => a - b)
}

/** Move one stop down (1) or up (-1). Returns false when there is nowhere to go. */
function page(dir: 1 | -1): boolean {
  if (!lenis || moving) return !!lenis
  const y = lenis.targetScroll
  const all = stops()
  const next = dir > 0 ? all.find((s) => s > y + 4) : [...all].reverse().find((s) => s < y - 4)
  if (next === undefined) return false
  moving = true
  lenis.scrollTo(next, {
    duration: PAGE_DURATION,
    easing: ease,
    lock: true,
    onComplete: () => {
      moving = false
    },
  })
  return true
}

/** Lenis hands every wheel / touch event here first; returning false keeps Lenis out of it. */
function onVirtualScroll({ deltaY, event }: VirtualScrollData): boolean {
  if (!lenis || event.type !== 'wheel' || !finePointer()) return true
  const e = event as WheelEvent
  if (e.ctrlKey || lenis.isStopped) return true // pinch zoom; a game or overlay owns the page
  if (e.composedPath().some((n) => n instanceof HTMLElement && n.hasAttribute('data-lenis-prevent'))) return true
  if (Math.abs(e.deltaX) > Math.abs(deltaY)) return true

  if (e.cancelable) e.preventDefault()
  const now = performance.now()
  if (now - lastWheel > GESTURE_GAP) wheelUsed = false
  lastWheel = now
  if (wheelUsed || moving || Math.abs(deltaY) < 2) return false
  wheelUsed = true
  page(deltaY > 0 ? 1 : -1)
  return false
}

function onKey(e: KeyboardEvent) {
  if (!lenis || lenis.isStopped || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
  const t = e.target as HTMLElement | null
  if (t?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return
  const down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)
  const up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)
  if (!down && !up) return
  e.preventDefault()
  page(down ? 1 : -1)
}

export function startSmoothScroll() {
  if (lenis || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  lenis = new Lenis({ autoRaf: true, lerp: 0.12, anchors: true, virtualScroll: onVirtualScroll })
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('keydown', onKey)
    lenis?.destroy()
    lenis = null
    moving = false
  }
}

/** Jump to the top of the page at once (the hero game starts there). */
export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo(0, 0)
}

/** Freeze page scrolling (while an overlay is open) and let it go again. */
export function pauseSmoothScroll(paused: boolean) {
  if (paused) lenis?.stop()
  else lenis?.start()
}
