import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useInView, useTransform } from 'motion/react'
import '@fontsource/marcellus/400.css'
import { IlloEarth, PRESETS } from './illo-earth'
import { HOME, type LatLng } from './geo'
import { PLACES, type Country, type Place } from './places'
import { Rocket } from 'lucide-react'
import { ABOUT_F, CONTACT_EMAIL, FEATURED, LINKS, type Project } from '@/data'
import { CardMedia } from '@/components/work'
import { CARD_STYLES, PinCardAlt, type CardStyle } from './pin-cards'
import { drawRocket, ROCKET_H, ROCKET_PIVOT, ROCKET_W } from './rocket-art'
import { CasePage, rectOf, type CasePhase, type Rect } from './case-page'
import { downloadResume, ResumePage } from './resume-page'
import { HOME_WORK_WIDTH, WorkGrid } from './work-section'
import { DesignsPage } from './designs-page'

/**
 * The globe portfolio's hero, as Bruno designed it in Figma ("Globe hero / C · Flat", node
 * 229:4488): a nav, a serif intro line, and the Halftone earth, big and upright, rising from the
 * bottom of a dark starry sky. Pins, scrolling between places and the fly-in to a project come next.
 *
 * The earth's look defaults to that pick (`f`), lit by the real sun: the side of the earth where
 * it's night right now is dark, with city lights (`?look=night` is the all-night version). The looks compared on the way stay reachable by
 * URL: `?look=a|b|c|e` (see `PRESETS`), `d` (studio), `poly`, `pixel`, `real`.
 */
// The old looks load only when asked for (`?look=…`), so they stay out of the site's main download.
const OLD: Record<string, () => Promise<new (canvas: HTMLCanvasElement, opts: { start: LatLng; reducedMotion?: boolean; onReady: () => void }) => { dispose(): void }>> = {
  poly: () => import('./poly-earth').then((m) => m.PolyEarth),
  pixel: () => import('./pixel-earth').then((m) => m.PixelEarth),
  real: () => import('./earth-scene').then((m) => m.EarthScene),
  d: () => import('./marble-earth').then((m) => m.MarbleEarth),
}
const MARBLE_BG = '#05060c' // marble-earth.ts's sky

/** Sky colour behind the canvas for each look, and whether it's dark (the text follows). */
const LOOKS: Record<string, { bg: string; dark: boolean }> = {
  ...Object.fromEntries(Object.entries(PRESETS).map(([id, p]) => [id, { bg: p.sky.base, dark: p.dark }])),
  d: { bg: MARBLE_BG, dark: true },
}

// Type: Marcellus for the headline and the logo; SF Pro for everything else (Display for the
// About text's larger size, Text for the small UI).
const SERIF = "'Marcellus', 'Instrument Serif', Georgia, serif"
const DISPLAY = "'SF Pro Display', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const SANS = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const EASE = [0.2, 0.7, 0.2, 1] as const
/** How long a card stays up, ms, before the globe flies on to a step the visitor queued. */
const HOLD = 650
/** The white curtain's ease: slow off the mark, fast through the middle, slow to rest. */
const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const

export function GlobePage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduce = !!useReducedMotion()
  const params = new URLSearchParams(location.search)
  const look = params.get('look') ?? 'f'
  // Other pin card looks, parked (pin-cards.tsx): only by address, `?card=atlas|stamp|pass|log`.
  const cardLook: CardStyle = CARD_STYLES.some((x) => x.id === params.get('card')) ? (params.get('card') as CardStyle) : 'now'
  // The sun is where it really is now; `?at=2026-12-04T23:00Z` (any date the browser parses) lights another moment.
  const at = params.get('at')
  const time = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : undefined
  const [ready, setReady] = useState(false)
  const [globeTop, setGlobeTop] = useState<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false) // the phone menu
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  // The footer comes in after its rocket has crossed the sky: then its text shows.

  // The phone menu closes on Escape and on a tap outside it.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element
      if (!t.closest('#globe-menu, [aria-controls="globe-menu"]')) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [menuOpen])
  // Which page shows: the globe, or Work (`#work`). Changing page drops a white curtain from the top;
  // the page swaps behind it, and the curtain lifts back up to reveal it (after fabio.freire.nom.br's
  // first load).
  // A project's case study is `#work/<slug>`, over Work: its card's cover flies into the page. The
  // live site's `?project=…` addresses land there too.
  const [initial] = useState(() => {
    const deep = new URLSearchParams(location.search).get('project')
    if (deep) history.replaceState(null, '', `${location.pathname}#work/${deep}`)
    return parseHash()
  })
  const [page, setPage] = useState<Page>(initial.page)
  const pageRef = useRef(page)
  pageRef.current = page
  const [caseView, setCaseView] = useState<{ slug: string; phase: CasePhase; from: Rect | null } | null>(
    initial.slug ? { slug: initial.slug, phase: 'opening', from: null } : null,
  )
  const caseRef = useRef(caseView)
  caseRef.current = caseView
  const openedHere = useRef(false) // opened by a click here, so "Back to work" can step back in history
  const caseFrom = useRef<Rect | null>(null) // the clicked card's cover, set just before the address changes
  // A card in the Work section opens its project: the cover flies out of the card to its place on
  // the project's page and the page opens around it (case-page.tsx); back flies it home again.
  const openCase = (slug: string, from: Rect) => {
    caseFrom.current = from
    openedHere.current = true
    location.hash = `work/${slug}`
  }
  const closeCase = () => {
    if (openedHere.current) history.back()
    else location.hash = 'work'
  }
  // Every link to the Resume also downloads the CV's PDF (Bruno: "it also downloads the resume").
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if ((e.target as Element | null)?.closest?.('a[href="#resume"]')) downloadResume()
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  const curtain = useMotionValue(-110) // the curtain's offset, % of the screen: -110 is up out of sight, its shadow too
  const curtainY = useTransform(curtain, (v) => `${v}%`)
  useEffect(() => {
    let run = 0
    // Down comes the curtain, `change` happens behind it, up it goes.
    const swap = async (change: () => void) => {
      const id = ++run
      setMenuOpen(false)
      if (reduce) return change()
      await animate(curtain, 0, { duration: 0.75, ease: CURTAIN_EASE })
      if (id !== run) return
      change()
      await new Promise((r) => window.setTimeout(r, 220))
      if (id !== run) return
      await animate(curtain, -110, { duration: 0.85, ease: CURTAIN_EASE })
    }
    const onHash = () => {
      const next = parseHash()
      const open = caseRef.current
      // Opened from a card (the home section's or the Work page's): no curtain, the cover flies into
      // the project's page.
      if (next.slug && caseFrom.current && (pageRef.current === 'home' || pageRef.current === 'work')) {
        const from = caseFrom.current
        caseFrom.current = null
        if (pageRef.current === 'home') setPage('case')
        setCaseView({ slug: next.slug, phase: 'opening', from })
        return
      }
      caseFrom.current = null
      // Back from an open project to where it was opened: the cover flies back into its card.
      if (
        open?.phase === 'open' &&
        !next.slug &&
        ((next.page === 'home' && pageRef.current === 'case' && target.current === WORK) || (next.page === 'work' && pageRef.current === 'work'))
      ) {
        setCaseView({ ...open, phase: 'closing' })
        return
      }
      if (next.page !== pageRef.current)
        return swap(() => {
          setPage(next.page)
          setCaseView(next.slug ? { slug: next.slug, phase: 'opening', from: null } : null)
        })
      // From one project to the next: swapped under the curtain.
      if (next.page === 'work' && next.slug && open && next.slug !== open.slug)
        swap(() => setCaseView({ slug: next.slug!, phase: 'opening', from: null }))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [reduce, curtain])
  const pins = useRef<(HTMLDivElement | null)[]>([])
  // The Work section rides up right under the globe as it leaves (the globe reports its bottom edge
  // every frame of the rise: `onAway`). Its cards deal in once it has nearly landed (`workPlay`), and
  // again each time it comes back up from the globe.
  const workSlide = useRef<HTMLDivElement>(null)
  const [workPlay, setWorkPlay] = useState(false)
  const workUnder = useRef(0) // where the Work section's top is now (0 once it has landed)
  const onAway = useRef((under: number, t: number) => {
    const el = workSlide.current
    if (!el) return
    workUnder.current = Math.max(0, under)
    el.style.transform = `translateY(${workUnder.current}px)`
    el.style.visibility = t > 0 ? 'visible' : 'hidden'
    // The planet rides with the section (it's drawn with the globe, so it's moved here).
    placePlanet.current(t > 0 && pageRef.current === 'home' && target.current <= WORK)
    if (t === 0) setWorkPlay(false)
    else if (under < window.innerHeight * 0.45) setWorkPlay(true)
  })
  // While Work or the Resume covers the globe (they swap behind the curtain), it stops drawing.
  useEffect(() => earthRef.current?.setPaused(page !== 'home'), [page])
  const earthRef = useRef<IlloEarth | null>(null)
  // Where the visitor is: 0 the intro (top of the globe), 1 the whole globe on home, then one step
  // per job, newest first. `card` is the place whose card shows (-1 while flying).
  const [step, setStep] = useState(0)
  const [card, setCard] = useState(-1)

  // In the earth view, if the visitor stops at a place (and there's somewhere left to go), bring the
  // scroll hint back after a few seconds; any step hides it again.
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    setIdle(false)
    if (step === 0 || step > PLACES.length || card !== step - 1) return
    const t = window.setTimeout(() => setIdle(true), 4000)
    return () => window.clearTimeout(t)
  }, [step, card])
  const preset = PRESETS[look]
  const light = LOOKS[look] ? !LOOKS[look].dark : false
  // Capture modes, for making pictures of the earth (the Figma frames and components use them):
  // `?bare` the earth without text, `?solo` the whole globe alone on a clear background, `?sky` the
  // sky alone with every star lit.
  const solo = params.has('solo')
  const skyOnly = params.has('sky')
  const bare = solo || skyOnly || params.has('bare')

  useEffect(() => {
    if (!canvas.current) return
    const base = { start: HOME, reducedMotion: reduce, onReady: () => setReady(true) }
    // Pins follow their places every frame: moved straight on the elements, not through React.
    const onPin = (i: number, x: number, y: number, facing: number) => {
      const el = pins.current[i]
      if (!el) return
      el.style.transform = `translate(${x}px, ${y}px)`
      // Fades out as the place turns toward the edge, gone round the back.
      const o = Math.min(1, Math.max(0, (facing - 0.1) / 0.2))
      el.style.opacity = String(o)
      el.style.visibility = o > 0 ? 'visible' : 'hidden'
    }
    const pinned = PLACES.map((p) => p.at)
    const illo = preset
      ? new IlloEarth(canvas.current, {
          ...base,
          preset,
          solo,
          skyOnly,
          time,
          drag: bare, // the page turns the globe (scroll); captures keep drag for framing by hand
          onLayout: setGlobeTop,
          pins: pinned,
          onPin: bare ? undefined : onPin,
          onAway: bare ? undefined : (under, t) => onAway.current(under, t),
        })
      : null
    earthRef.current = illo
    illo?.setPaused(pageRef.current !== 'home') // opened straight onto Work or the Resume
    let earth: { dispose(): void } | null = illo
    let gone = false
    if (!illo) {
      const el = canvas.current
      ;(OLD[look] ?? OLD.poly)().then((Old) => {
        if (!gone) earth = new Old(el, base)
      })
    }
    return () => {
      gone = true
      earthRef.current = null
      earth?.dispose()
    }
  }, [reduce, look, preset, solo, skyOnly, bare, at]) // eslint-disable-line react-hooks/exhaustive-deps -- `time` is read from `at`

  // Each step flies the globe to its place, drawing a line from the place it left; the card shows on
  // landing. Scrolls that come in faster than that queue up (`target`): the globe still stops at
  // every place in between long enough to show its card, flying quicker while more are waiting.
  const leftStep = useRef(0)
  const target = useRef(0) // the step the visitor has scrolled to
  const busy = useRef(false) // flying, or holding on a card before the next queued step
  const pump = useRef(() => {})
  pump.current = () => {
    if (busy.current) return
    const at = leftStep.current
    const to = target.current
    if (to === at) return
    // Between places the globe stops at each one on the way (Next/Previous clicked quickly);
    // into or out of the globe (scrolling) it goes straight there.
    setStep(onGlobe(at) && onGlobe(to) ? at + Math.sign(to - at) : to)
  }
  // The place the visitor was last at: scrolling back up from Work returns there.
  const lastPlace = useRef(1)
  // From the globe to Work the page scrolls freely: the scroll moves the globe up and away (and Work
  // up under it), one to one. `drift` is how far, 0 (on the globe) to 1 (at Work); partway, the
  // place's card and Next/Previous are hidden (`adrift`).
  const drift = useRef(0)
  const [adrift, setAdrift] = useState(false)
  const driftTo = (to: number) => {
    const earth = earthRef.current
    if (!earth) return
    to = Math.min(1, Math.max(0, to))
    drift.current = to
    earth.follow(to)
    setAdrift(to > 0 && to < 1)
    if (to >= 1 && target.current !== WORK) {
      target.current = WORK
      pump.current()
    } else if (to <= 0 && target.current === WORK) {
      target.current = lastPlace.current
      pump.current()
    }
  }
  const driftBy = (dy: number) => driftTo(drift.current + dy / Math.max(1, earthRef.current?.awayDistance() ?? 1))
  const driftByRef = useRef(driftBy)
  driftByRef.current = driftBy
  const driftToRef = useRef(driftTo)
  driftToRef.current = driftTo
  // The Work section's scrolling box (it scrolls inside; the rest of this page steps).
  const workScroll = useRef<HTMLDivElement>(null)
  const moveRef = useRef((_: number) => {})
  // Presses of Previous / Next (clicks or arrow keys), for their press animation.
  const [kicks, setKicks] = useState({ left: 0, right: 0 })
  /** Next/Previous: one place on, or back (they show only on the globe). */
  const move = (dir: number) => {
    setKicks((k) => (dir < 0 ? { ...k, left: k.left + 1 } : { ...k, right: k.right + 1 }))
    const from = onGlobe(target.current) ? target.current : lastPlace.current
    target.current = Math.min(WORK - 1, Math.max(1, from + dir))
    pump.current()
  }
  moveRef.current = move
  // After landing, a queued step waits this long so its card is seen.
  const landedAt = useRef(0) // when the globe last landed (and could be scrolled away)
  const settle = () => {
    busy.current = true
    window.setTimeout(() => {
      busy.current = false
      landedAt.current = performance.now()
      pump.current()
    }, target.current !== leftStep.current ? HOLD : 0)
  }
  useEffect(() => {
    const earth = earthRef.current
    if (!earth || !ready || bare) return
    const left = leftStep.current
    leftStep.current = step
    if (onGlobe(step)) lastPlace.current = step
    // However it got there (the scroll, keys, a swipe), the exit is at its end.
    drift.current = step >= WORK ? 1 : 0
    setAdrift(false)
    // Work (past the last place; About and the footer scroll on under it): the globe stays put while it leaves the screen.
    earth.leave(step >= WORK)
    if (step >= WORK) {
      setCard(-1)
      return settle()
    }
    const here = step === 0 ? 0 : step - 1
    // Back from Work: the globe is already there, only its card comes back.
    if (left >= WORK) {
      setCard(here)
      return settle()
    }
    const to = PLACES[here]
    const hop: [LatLng, LatLng] | null = left > 0 && step > 0 && left !== step ? [PLACES[left - 1].at, to.at] : null
    setCard((c) => (c === here ? c : -1))
    // The line into a freelance job is dotted.
    const dotted = to.kind === 'job' && !!to.freelance
    // More steps waiting: fly (and draw the line) quicker.
    const speed = target.current !== step ? 1.9 : 1
    busy.current = true
    earth.travel(
      to.at,
      step === 0 ? 'hero' : 'focus',
      hop,
      () => {
        if (leftStep.current !== step) return
        setCard(here)
        settle()
      },
      dotted,
      speed,
    )
  }, [step, ready, bare, look]) // eslint-disable-line react-hooks/exhaustive-deps -- `settle` reads refs only

  // The Work section's small planet: far out at the right, past the grid's right edge
  // (work-section.tsx's column: HOME_WORK_WIDTH at most, its padding), halfway down. It's part
  // of the section: it rides up and down with it, no animation of its own, and goes when it does;
  // the cards scroll over it. Phones have no room for it.
  const placePlanet = useRef((_on: boolean) => {})
  placePlanet.current = (on: boolean) => {
    const earth = earthRef.current
    if (!earth || bare) return
    const W = window.innerWidth
    const H = window.innerHeight
    if (!on || W < 640) return earth.setPlanet(false, undefined, true)
    const clamp = (lo: number, v: number, hi: number) => Math.min(hi, Math.max(lo, v))
    const pad = clamp(20, W * 0.05, 64)
    const r = Math.min(56, Math.min(W, H) * 0.05)
    // Out in the open sky past the grid's right edge, halfway down the window: drifting, a bit lost.
    const gridRight = (W + Math.min(HOME_WORK_WIDTH, W)) / 2 - pad
    const x = W - Math.max(r * 1.5, (W - gridRight) * 0.45)
    // It drifts up at a third of the scroll: far off, behind the cards.
    const y = workUnder.current + H * 0.47 - (workScroll.current?.scrollTop ?? 0) * 0.35
    earth.setPlanet(y > -r * 3, { x, y, r }, true)
  }
  useEffect(() => {
    if (ready) placePlanet.current(page === 'home' && step === WORK)
  }, [step, page, ready])

  // One scroll (wheel gesture, swipe or key) = one step. A trackpad flick sends a long stream of
  // wheel events: only the start of a gesture counts.
  useEffect(() => {
    if (bare || !preset) return
    const last = WORK // steps: intro, home, then each job, then Work (About and the footer scroll on in its box)
    let lastWheel = 0
    let sum = 0
    let armed = false
    let lockedUntil = 0
    const go = (dir: number) => {
      const now = performance.now()
      if (now < lockedUntil) return
      lockedUntil = now + 300
      // Scrolling goes through the sections, not the places: intro → the globe (at the place it was
      // last at) → Work, and back. Next/Previous move between the places. From Work on the page
      // scrolls freely (About and the footer are in Work's box).
      stepGesture = gesture
      const from = target.current
      let to: number
      if (dir > 0) to = from === 0 ? lastPlace.current : onGlobe(from) ? WORK : Math.min(last, from + 1)
      else to = from === WORK ? lastPlace.current : 0
      target.current = to
      pump.current()
    }
    // Only the globe steps; the Work page scrolls as pages do.
    const away = () => pageRef.current !== 'home'
    // Work, About and the footer scroll freely inside one box: only a gesture that starts with it
    // already at its top steps back up, to the globe. The gesture that brought the visitor in doesn't
    // scroll it.
    let gesture = 0
    let stepGesture = -1 // the wheel gesture that stepped between the hero and the globe: the rest of it is spent
    const workBox = () => (target.current === WORK && leftStep.current === WORK ? workScroll.current : null)
    const atEdge = (el: HTMLElement, dir: number) =>
      dir > 0 ? el.scrollTop + el.clientHeight >= el.scrollHeight - 2 : dir < 0 ? el.scrollTop <= 1 : false
    // Left just off either end (a glide dying out, a nudge): it settles back there.
    let snap = 0
    const settleDrift = () => {
      window.clearTimeout(snap)
      snap = window.setTimeout(() => {
        const d = drift.current
        if (d > 0 && d < 0.06) driftToRef.current(0)
        else if (d > 0.94 && d < 1) driftToRef.current(1)
      }, 250)
    }
    /** Whether a scroll of `dy` moves the globe's exit: down from a place, partway, or up from Work's top. */
    const drifts = (dy: number) => {
      const d = drift.current
      const t = target.current
      if (d > 0 && d < 1) return true
      // Not while the globe is still flying in (from the hero, or between places): it scrolls away
      // only once it has landed.
      if (onGlobe(t) && d === 0) return dy > 0 && !busy.current && leftStep.current === t
      if (t === WORK && d === 1) {
        const el = workBox()
        return dy < 0 && !!el && el.scrollTop <= 0
      }
      return false
    }
    const onWheel = (e: WheelEvent) => {
      if (away()) return
      const now = performance.now()
      const fresh = now - lastWheel > 220
      lastWheel = now
      if (fresh) {
        gesture++
        sum = 0
        armed = true
      }
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      // The rest of a gesture that stepped from the hero waits for the globe to land (a beat more for
      // a trackpad's glide to die down); scrolling on after that carries on down to Work.
      if (gesture === stepGesture && (busy.current || leftStep.current !== target.current || now - landedAt.current < 150))
        return e.preventDefault()
      // Between the globe and Work the wheel scrolls the globe away (or back), as a page scrolls.
      if (drifts(dy)) {
        e.preventDefault()
        armed = false // a scroll that came back up to the globe doesn't step on to the intro
        driftByRef.current(dy)
        return settleDrift()
      }
      if (target.current === WORK) return // Work, About and the footer scroll in their box
      e.preventDefault()
      sum += dy
      if (!armed || Math.abs(sum) <= 24) return
      // The wheel only steps between the hero and the globe; from the globe on, it scrolls.
      const dir = Math.sign(sum)
      const t = target.current
      if ((t === 0 && dir > 0) || (onGlobe(t) && drift.current === 0 && dir < 0)) {
        armed = false
        go(dir)
      }
    }
    // Touch: a swipe steps between the intro and the globe; from the globe to Work the finger drags
    // the globe away (or back), and Work scrolls in its box.
    let touchY = 0
    let lastTouch = 0
    let dragged = false
    const onTouchStart = (e: TouchEvent) => {
      touchY = lastTouch = e.touches[0].clientY
      dragged = false
    }
    const onTouchMove = (e: TouchEvent) => {
      if (away()) return
      const y = e.touches[0].clientY
      const dy = lastTouch - y
      lastTouch = y
      if (!dy || !drifts(dy)) return
      if (e.cancelable) e.preventDefault()
      dragged = true
      driftByRef.current(dy)
    }
    const onTouchEnd = (e: TouchEvent) => {
      if (dragged) settleDrift()
      if (away() || dragged) return
      const dy = touchY - e.changedTouches[0].clientY
      const t = target.current
      // Only the intro and the globe step: down from the intro, up from a place.
      if (Math.abs(dy) > 40 && ((t === 0 && dy > 0) || (onGlobe(t) && drift.current === 0 && dy < 0))) go(Math.sign(dy))
    }
    // On Work the keys scroll the box first, then go back up from its top; partway, they finish the
    // way they point.
    // The arrows go a section at a time (Work, About, the footer), scrolling there; Page Up/Down and
    // Space page through the box.
    let aim: number | null = null // where an arrow's scroll is heading, while it's on its way
    let aimEnd = 0
    const keyStep = (dir: number, bySection: boolean) => {
      const el = workBox()
      const d = drift.current
      if (d > 0 && d < 1) return driftToRef.current(dir > 0 ? 1 : 0)
      if (el && bySection) {
        const max = el.scrollHeight - el.clientHeight
        // Each section's top (they're the box's children; the first is the box's own top).
        const tops = [...el.children].map((c, i) => (i === 0 ? 0 : Math.min(max, (c as HTMLElement).offsetTop - el.offsetTop)))
        const from = aim ?? el.scrollTop
        const next = dir > 0 ? tops.find((y) => y > from + 4) : [...tops].reverse().find((y) => y < from - 4)
        if (next !== undefined) {
          aim = next
          window.clearTimeout(aimEnd)
          aimEnd = window.setTimeout(() => (aim = null), 900)
          return el.scrollTo({ top: next, behavior: 'smooth' })
        }
        if (dir > 0) return
        aim = null
      } else if (el && !atEdge(el, dir)) return el.scrollBy({ top: dir * el.clientHeight * 0.8, behavior: 'smooth' })
      if (!(target.current === WORK && dir > 0)) go(dir)
    }
    const onKey = (e: KeyboardEvent) => {
      if (away()) return
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return
      if (e.key === 'ArrowDown') keyStep(1, true)
      else if (e.key === 'ArrowUp') keyStep(-1, true)
      else if (['PageDown', ' '].includes(e.key)) keyStep(1, false)
      else if (e.key === 'PageUp') keyStep(-1, false)
      else if (onGlobe(target.current) && e.key === 'ArrowRight') moveRef.current(1)
      else if (onGlobe(target.current) && e.key === 'ArrowLeft') moveRef.current(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(snap)
      window.clearTimeout(aimEnd)
    }
  }, [bare, preset])

  // This page never scrolls, so drop the space the site reserves for a scrollbar: the canvas is
  // sized to the whole window and the earth would sit off-centre next to the text otherwise.
  useEffect(() => {
    const root = document.documentElement
    const before = root.style.scrollbarGutter
    root.style.scrollbarGutter = 'auto'
    if (solo) root.style.background = 'transparent'
    return () => void (root.style.scrollbarGutter = before)
  }, [solo])

  const ink = light ? '#1c2440' : '#e8eef8'
  const fadeIn = (delay: number) => ({
    initial: { opacity: 0, y: 12 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: reduce ? 0 : 1.1, delay: reduce ? 0 : delay, ease: EASE },
  })
  // Phones, on the globe: the place's card sits under the globe, full width, easier to read.
  const dock = phone && onGlobe(step) && !adrift
  // The intro text: in on arrival, out (upward) once the visitor starts exploring, back at the top.
  const intro = (delay: number) => ({
    initial: { opacity: 0, y: 12 },
    animate: ready ? (step === 0 ? { opacity: 1, y: 0 } : { opacity: 0, y: -28 }) : undefined,
    transition: { duration: reduce ? 0 : step === 0 ? 1.1 : 0.6, delay: reduce || step > 0 ? 0 : delay, ease: EASE },
  })

  // The page box is `overflow-clip`, not hidden: the pin cards reach past the edges, and a hidden
  // box can still be scrolled sideways (by focus or scrollIntoView). `flow-root` keeps the heading's
  // margin inside it.
  return (
    <div className="relative flow-root h-svh overflow-clip" style={{ background: solo ? 'transparent' : (LOOKS[look]?.bg ?? '#000') }}>
      <motion.canvas
        ref={canvas}
        aria-hidden
        className="absolute top-0 left-0 h-full w-full"
        initial={bare ? false : { opacity: 0, y: 40 }} // captures need the finished picture, not the fade-in
        animate={ready ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: reduce ? 0 : 1.6, ease: EASE }}
      />

      {!bare && (
        <>
          {/* The top bar: on wider screens the floating pill of Work and the project pages (logo, links,
              Contact me), centred; Work shows as the current page while the Work section is up. */}
          <motion.nav
            {...fadeIn(0.3)}
            aria-label="Main"
            className={`absolute inset-x-0 top-0 ${menuOpen ? 'z-30' : 'z-10'} flex h-[84px] items-center justify-center px-4`}
          >
            <PillBar current={null} dark logoHref="/" className="hidden sm:flex" />
            {/* Phones: the logo stays at the left in every view, a burger at the right instead of the
                links; the burger opens them full screen. */}
            <a
              href="/"
              className="absolute top-1/2 left-[clamp(20px,6.67vw,96px)] -translate-y-1/2 text-[24px] leading-none tracking-[-0.03em] sm:hidden"
              style={{ fontFamily: SERIF, color: light ? ink : '#fafafa' }}
            >
              bruno.
            </a>
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="globe-menu"
              onClick={() => setMenuOpen((o) => !o)}
              className="absolute top-[20px] right-3 grid size-11 place-items-center rounded-full sm:hidden"
            >
              <span aria-hidden className="relative block h-[12px] w-[20px]">
                <span
                  className={`absolute left-0 h-[1.5px] w-full rounded-full bg-[#fafafa] transition-transform duration-300 ${menuOpen ? 'top-[5px] rotate-45' : 'top-0'}`}
                />
                <span
                  className={`absolute left-0 h-[1.5px] w-full rounded-full bg-[#fafafa] transition-transform duration-300 ${menuOpen ? 'top-[5px] -rotate-45' : 'top-[10px]'}`}
                />
              </span>
            </button>
          </motion.nav>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                id="globe-menu"
                className="absolute inset-2 z-20 flex flex-col rounded-[10px] border border-white/10 bg-[#0c0f20]/70 px-4 pt-[84px] pb-6 backdrop-blur-xl sm:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}
                style={{ fontFamily: SANS }}
              >
                {NAV.map(({ label, href, external }, k) => (
                  <motion.a
                    key={label}
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                    onClick={() => setMenuOpen(false)}
                    className="flex h-14 items-center rounded-[10px] px-3 text-[28px] font-medium tracking-[-0.02em] text-[#fafafa] active:bg-white/10"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.05 + k * 0.04, ease: EASE }}
                  >
                    {label}
                  </motion.a>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.h1
            {...intro(0.6)}
            className="pointer-events-none relative z-10 mx-auto mt-[clamp(128px,18.3vh,280px)] max-w-[calc(17.75em+48px)] px-6 text-center text-[clamp(28px,2.78vw,40px)] min-[1600px]:text-[min(3.4vw,4.9vh)] leading-[1.2] font-normal tracking-[-0.02em]"
            style={{ fontFamily: SERIF, color: ink }}
          >
            I’m Bruno, I’ve been designing products for companies across the globe for 8 years now. Today I
            also build <span className="whitespace-nowrap">AI-native.</span>
          </motion.h1>

          {/* The hint breathes in and out, like a game's "press start". On the intro it sits above
              the globe; in the earth view it comes back at the bottom after a few idle seconds. */}
          {globeTop !== null && (
            <motion.p
              {...intro(0.9)}
              className="pointer-events-none absolute inset-x-0 z-10 text-center text-[14px] leading-[1.2] tracking-[-0.02em]"
              style={{ top: globeTop - 40, fontFamily: SANS, color: '#c9c9c9' }}
            >
              <Breathe reduce={!!reduce}>Scroll to explore my work</Breathe>
            </motion.p>
          )}
          <AnimatePresence>
            {idle && (
              <motion.p
                key="idle-hint"
                className="pointer-events-none absolute inset-x-0 bottom-6 z-10 text-center text-[14px] leading-[1.2] tracking-[-0.02em]"
                style={{ fontFamily: SANS, color: '#c9c9c9' }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.25 } }}
                transition={{ duration: reduce ? 0 : 1.2, ease: EASE }}
              >
                {/* On the globe, scrolling now leaves it (Next/Previous go place by place). */}
                <Breathe reduce={!!reduce}>Scroll to continue</Breathe>
              </motion.p>
            )}
          </AnimatePresence>

          {/* Work: the projects as a grid of dark tiles over the sky, right under the globe: it rides up
              behind it (`onAway` moves the outer box), then scrolls in its own box (under
              the bar). Scrolling out of it, either way, sweeps the cards off to the right. */}
          <div
            ref={workSlide}
            className="absolute inset-0 z-[5]"
            style={{ visibility: 'hidden' }}
            inert={page !== 'home' || step !== WORK}
          >
            <motion.div
              ref={workScroll}
              aria-label="Selected work"
              role="region"
              className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] pt-[clamp(104px,15vh,160px)] [&::-webkit-scrollbar]:hidden"
              // No scroll bar: a bar would flash up at the edge as the section rides in and away.
              // Work, then About and the footer, scrolling as a page does; the planet drifts up slower.
              onScroll={() => placePlanet.current(pageRef.current === 'home' && target.current === WORK)}
            >
              <WorkGrid
                onOpen={openCase}
                picked={page === 'case' ? (caseView?.slug ?? null) : null}
                reduce={!!reduce}
                root={workScroll}
                play={workPlay}
                // Off Work, unless it's partway (the page scrolling between the globe and Work).
                leaving={step !== WORK && !adrift}
              />
              <Outro root={workScroll} reduce={!!reduce} />
              <Footer root={workScroll} reduce={!!reduce} />
            </motion.div>
          </div>

              {/* The docked card (phones): under the whole globe, which sits centred at 53% of the
              height with a radius of min(40% of the height, 44% of the width) (illo-earth, frame). */}
          {dock && (
            <div
              className="pointer-events-none absolute inset-x-4 z-10 flex justify-center"
              style={{ top: 'calc(53svh + min(40svh, 44vw) + 20px)', fontFamily: SANS }}
            >
              <AnimatePresence mode="wait">
                {card >= 0 && (
                  <motion.div
                    key={card}
                    className="pointer-events-auto w-full max-w-[440px]"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.45, ease: EASE } }}
                    exit={{ opacity: 0, y: -6, transition: { duration: reduce ? 0 : 0.2, ease: EASE } }}
                  >
                    <PinCard place={PLACES[card]} docked />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* On the globe: Previous and Next in the sky either side, to go place by place
              (scrolling leaves the globe). None before the first place or past the last. */}
          <AnimatePresence>
            {page === 'home' && onGlobe(step) && !adrift && (
              <motion.div
                key="place-nav"
                className="pointer-events-none absolute inset-0 z-20"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 0.4, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.3, ease: EASE } }}
                style={{ fontFamily: SANS }}
              >
                {step > 1 && (
                  <PlaceButton side="left" onClick={() => move(-1)} kick={kicks.left} reduce={!!reduce}>
                    Previous
                  </PlaceButton>
                )}
                {step < WORK - 1 && (
                  <PlaceButton side="right" onClick={() => move(1)} kick={kicks.right} idle={idle} reduce={!!reduce}>
                    Next
                  </PlaceButton>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pins: one per place, only the current one's showing. The outer box sits on the
              place (moved every frame): a dot marks it, the card sits just to its right. */}
          {PLACES.map((place, i) => (
            <div
              key={i}
              ref={(el) => void (pins.current[i] = el)}
              className="pointer-events-none absolute top-0 left-0 z-10"
              style={{ opacity: 0 }}
              aria-hidden={card !== i}
            >
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={card === i && !adrift ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: reduce ? 0 : card === i ? 0.5 : 0.25, ease: EASE }}
                style={{ transformOrigin: 'left center' }}
              >
                <span className="absolute -top-[5px] -left-[5px] size-[10px] rounded-full bg-white shadow-[0_0_0_1px_#2d9cdb]" />
                <span className="absolute -top-[5px] -left-[5px] size-[10px] animate-ping rounded-full bg-[#fafafa]/60 motion-reduce:hidden" />
                {/* Landing: a ring flashes out from the pin, like a checkpoint reached. */}
                {card === i && !reduce && (
                  <motion.span
                    className="absolute -top-[5px] -left-[5px] size-[10px] rounded-full border-2 border-white"
                    initial={{ scale: 0.6, opacity: 1 }}
                    animate={{ scale: 5, opacity: 0 }}
                    transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
                  />
                )}
                {/* On phones (on the globe) the card sits under the globe instead: below. */}
                {dock ? null : cardLook === 'now' ? <PinCard place={place} /> : <PinCardAlt place={place} look={cardLook} />}
              </motion.div>
            </div>
          ))}

          <AnimatePresence>
            {page === 'work' && <WorkPage key="work" reduce={!!reduce} picked={caseView?.slug ?? null} onOpen={openCase} />}
            {page === 'designs' && <DesignsPage key="designs" reduce={!!reduce} nav={<PillNav current="Designs" dark />} />}
            {page === 'resume' && <ResumePage key="resume" reduce={!!reduce} nav={<PillNav current="Resume" />} />}
          </AnimatePresence>
          {(page === 'work' || page === 'case') && caseView && (() => {
            const p = FEATURED.find((x) => x.slug === caseView.slug)
            return (
              p && (
                <CasePage
                  key={p.slug}
                  project={p}
                  phase={caseView.phase}
                  from={caseView.from}
                  cardRect={() => {
                    const list = pageRef.current === 'work' ? '[data-work-page]' : '[data-work-home]'
                    const el = document.querySelector(`${list} [data-work-cover="${p.slug}"]`)
                    return el ? rectOf(el) : null
                  }}
                  onOpened={() => setCaseView((v) => v && { ...v, phase: 'open' })}
                  onClosed={() => {
                    openedHere.current = false
                    setCaseView(null)
                    // Flown back into its card: the page it was opened from is under it already.
                    if (pageRef.current === 'case') setPage('home')
                  }}
                  onBack={closeCase}
                  reduce={reduce}
                />
              )
            )
          })()}
          {/* The curtain between pages: above everything, a tile's dark blue (Work and the projects are
              dark now), with a soft shadow under its edge so it reads lifting off the page. */}
          <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[60] bg-[#181c31] shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
            style={{ y: curtainY }}
          />
        </>
      )}
    </div>
  )
}

/** The floating glass bar at the top of Work and Resume: logo, links (the current one dark), Contact me. */
function PillNav({ current, dark = false }: { current: string; dark?: boolean }) {
  return (
    <header className="sticky top-0 z-10 flex justify-center px-4 pt-4">
      <nav aria-label="Main">
        <PillBar current={current} dark={dark} />
      </nav>
    </header>
  )
}

/**
 * The bar itself, a floating pill: the logo, the links (the current one bright) and a Contact me
 * button. Apple-style glass: see-through, the page blurred and saturated behind it, a hairline edge
 * and a soft shadow; `dark` for the dark pages and the globe, light for the Resume.
 */
function PillBar({
  current,
  dark = false,
  logoHref = '#',
  className = 'flex',
}: {
  current: string | null
  dark?: boolean
  logoHref?: string
  className?: string
}) {
  return (
    <div
      className={`${className} h-14 items-center gap-[clamp(4px,1vw,14px)] rounded-full border pr-2 pl-6 text-[15px] backdrop-blur-2xl backdrop-saturate-[1.8] ${dark ? 'border-white/[0.1] bg-[#181c31]/70 text-[#fafafa] shadow-[0_12px_36px_-10px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]' : 'border-white/70 bg-white/55 shadow-[0_12px_36px_-10px_rgba(12,15,32,0.22),0_1px_3px_rgba(12,15,32,0.06),0_0_0_0.5px_rgba(12,15,32,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]'}`}
      style={{ fontFamily: SANS }}
    >
      <a href={logoHref} className="pr-[clamp(4px,1vw,14px)] text-[22px] leading-none tracking-[-0.03em]" style={{ fontFamily: SERIF }}>
        bruno.
      </a>
      {NAV.filter((l) => l.label !== 'Contact me').map(({ label, href, external }) => (
        <a
          key={label}
          href={href}
          {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
          aria-current={label === current ? 'page' : undefined}
          className={`flex h-10 items-center rounded-full px-4 whitespace-nowrap transition-colors duration-200 ${dark ? 'hover:bg-white/[0.08] hover:text-[#fafafa]' : 'hover:bg-[#0c0f20]/[0.06]'} ${label === current ? `font-medium ${dark ? 'text-[#fafafa]' : 'text-[#0c0f20]'}` : `${dark ? 'text-[#8a93a8]' : 'text-[#5b6070]'} max-sm:hidden`}`}
        >
          {label}
        </a>
      ))}
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className={`ml-[clamp(4px,1vw,14px)] flex h-10 items-center rounded-full px-5 font-medium whitespace-nowrap transition-colors ${dark ? 'bg-[#f3ecdf] text-[#0c0f20] hover:bg-white' : 'bg-[#0c0f20] text-white hover:bg-[#1d2346]'}`}
      >
        Contact me
      </a>
    </div>
  )
}

/**
 * Work: the featured projects as cards, two to a row, on a white page of its own over the globe. A
 * floating bar sits centred at the top (logo · links · a Contact button, raised on a soft shadow) and
 * stays as the page scrolls. The title and the cards come up one after another as the curtain lifts.
 */
function WorkPage({ reduce, picked, onOpen }: { reduce: boolean; picked: string | null; onOpen: (slug: string, from: Rect) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  const rise = (k: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 40 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : 1.1, delay: reduce ? 0 : 0.55 + k * 0.08, ease: EASE },
  })
  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-white text-[#0c0f20] outline-none"
      style={{ fontFamily: SANS }}
      exit={{ opacity: 1 }} // it goes behind the curtain, not before
      transition={{ duration: 0 }}
    >
      <PillNav current="Work" />

      <div className="mx-auto w-full px-[clamp(20px,4vw,64px)]" style={{ maxWidth: 1600 }}>
        <motion.div {...rise(0)} className="mt-[clamp(56px,11vh,128px)] text-center">
          <h1 className="text-[clamp(48px,6.4vw,104px)] leading-none tracking-[-0.02em]" style={{ fontFamily: SERIF }}>
            Selected work
          </h1>
          <p className="mx-auto mt-5 max-w-[40em] text-balance text-[clamp(16px,1.3vw,19px)] leading-[1.45] text-[#5b6070]">
            A few projects for companies across the world and personal experiments
          </p>
        </motion.div>

        {/* Two columns (one on phones). */}
        <ul data-work-page className="mt-[clamp(48px,8vh,96px)] grid gap-x-[clamp(20px,2.5vw,40px)] gap-y-[clamp(40px,5vw,64px)] pb-[clamp(80px,14vh,160px)] md:grid-cols-2">
          {FEATURED.map((p, i) => (
            <motion.li key={p.slug} {...rise(1 + i)}>
              <WorkCard project={p} picked={picked === p.slug} onOpen={onOpen} />
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.div>
  )
}

/** A project on the Work page: its cover (a video plays while hovered), then the client, year and line. */
function WorkCard({ project, picked, onOpen }: { project: Project; picked: boolean; onOpen: (slug: string, from: Rect) => void }) {
  const [hovered, setHovered] = useState(false)
  const cover = useRef<HTMLDivElement>(null)
  // While its case study is open, the cover is up on that page: the one here hides.
  // Every card opens: its cover grows into the project's page (the case study, where one is written;
  // otherwise its title, tags and cover). Cmd/ctrl-click still opens its address in a new tab.
  return (
    <a
      href={`#work/${project.slug}`}
      aria-label={`${project.client}: ${project.line}`}
      onClick={(e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        if (cover.current) onOpen(project.slug, rectOf(cover.current))
      }}
      className="group/card block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#2d9cdb]/60 focus-visible:ring-offset-4"
      onPointerEnter={(e: React.PointerEvent) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <div
        ref={cover}
        data-work-cover={project.slug}
        className={`relative aspect-[786/484] overflow-hidden rounded-xl border border-[#0c0f20]/[0.08] bg-[#f3f4f7] transition-shadow duration-500 group-hover/card:shadow-[0_18px_40px_-16px_rgba(12,15,32,0.28)]`}
        // Inline, so the case page can show it again for its cross-fade before it lets go.
        style={{ visibility: picked ? 'hidden' : undefined }}
      >
        {project.media.kind === 'soon' ? (
          // The shared "Coming soon" panel is for the dark site: a light one here.
          <div className="grid size-full place-items-center">
            <span className="text-[clamp(20px,2vw,28px)] text-[#5b6070] transition-transform duration-[1.4s] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.03]" style={{ fontFamily: SERIF }}>
              Coming soon
            </span>
          </div>
        ) : (
          <CardMedia media={project.media} label={project.client} active hovered={hovered} />
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-6">
        <h2 className="text-[clamp(22px,1.8vw,26px)] leading-tight" style={{ fontFamily: SERIF }}>
          {project.client}
        </h2>
        {project.year && <span className="shrink-0 text-[14px] text-[#5b6070] tabular-nums">{project.year}</span>}
      </div>
      <p className="mt-1.5 flex items-center gap-2 text-[clamp(16px,1.25vw,18px)] font-medium text-[#3f4454]">
        {project.line}
        {/* A small arrow that nudges up and right on hover. */}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="shrink-0 transition-transform duration-300 group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5">
          <path d="M3 9L9 3M9 3H4M9 3V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </p>
    </a>
  )
}

/** After Work, in the same scroll: the About text from the live site (section 3), in this page's serif. */
function Outro({ root, reduce }: { root: RefObject<HTMLElement | null>; reduce: boolean }) {
  // The text simply fades in as it scrolls into view (the word-by-word fill of the live site was too busy here).
  const words = ABOUT_F[0]
    .map((seg) => seg.t)
    .join('')
    .replace(/\n/g, ' \n ')
    .split(' ')
    .filter(Boolean)
  return (
    <motion.section
      aria-label="About"
      className="flex min-h-svh flex-col items-center justify-center px-6 py-[clamp(96px,16vh,180px)]"
      initial={{ opacity: 0, y: reduce ? 0 : 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ root, amount: 0.35 }}
      transition={{ duration: reduce ? 0 : 1.2, ease: EASE }}
    >
      <p
        style={{ fontFamily: DISPLAY, maxWidth: ABOUT_WIDTH }}
        className="w-full text-left text-[clamp(21px,2vw,30px)] font-medium leading-[1.45] tracking-[-0.015em] text-[#fafafa] [text-wrap:pretty]"
      >
        {words.map((word, i) =>
          word === '\n' ? (
            <span key={i} aria-hidden className="block h-[0.8em]" />
          ) : (
            <span key={i}>
              {i > 0 && words[i - 1] !== '\n' && ' '}
              {word}
            </span>
          ),
        )}
      </p>
      <div className="mt-10 flex w-full" style={{ maxWidth: ABOUT_WIDTH }}>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="group/rocket flex h-12 items-center gap-2 rounded-[10px] border-[1.5px] border-white/35 px-6 text-[17px] font-medium text-[#fafafa] transition-colors hover:bg-white/10"
          style={{ fontFamily: SANS }}
        >
          Get in touch
          {/* On hover the rocket trembles, as if about to launch (index.css, rocket-tremble). */}
          <Rocket
            className="size-[18px] group-hover/rocket:animate-[rocket-tremble_0.32s_ease-in-out_infinite] motion-reduce:animate-none"
            strokeWidth={1.75}
            aria-hidden
          />
        </a>
      </div>
    </motion.section>
  )
}

/**
 * The footer, at the end of the scroll after About: a screen tall, its content at the bottom. The
 * invitation in Marcellus ("Want to build something?" and a "Let’s talk" email link); beside it the
 * site's pages, socials, contact. Once it's mostly in view a rocket flies across and the text
 * materializes behind it; scrolled right out of view, it's ready to fly again.
 */
function Footer({ root, reduce }: { root: RefObject<HTMLElement | null>; reduce: boolean }) {
  const box = useRef<HTMLElement>(null)
  const ref = useRef<HTMLDivElement>(null) // the content, bottom padding included
  const shown = useInView(box, { root, amount: 0.3 })
  const near = useInView(box, { root })
  const [show, setShow] = useState(false) // the rocket's flight is on
  const [launched, setLaunched] = useState(false) // the rocket has (nearly) crossed: the text comes up
  if (shown && !show) setShow(true)
  if (!near && show) {
    setShow(false)
    setLaunched(false)
  }
  const onLaunched = () => setLaunched(true)
  const talk = useRef<HTMLAnchorElement>(null) // "Let's talk.": the rocket flies along its line
  // The rocket's height: the middle of "Let's talk." (offsets ignore transforms).
  const lane = () => {
    const c = ref.current
    const t = talk.current
    return c && t ? c.offsetTop + t.offsetTop + t.offsetHeight * 0.55 : window.innerHeight * 0.7
  }
  // Where it comes back to and floats: in the open sky at the right, between the top bar and the text.
  const dock = () => {
    const top = ref.current?.offsetTop ?? window.innerHeight * 0.55
    return { x: window.innerWidth * 0.76, y: (TOP_BAR + top) / 2 }
  }
  // Once the rocket has passed, the text materializes in square pixels, left to right behind it:
  // a mask of 4px cells, each switching on at its own moment (a random part and a sweep across).
  useLayoutEffect(() => {
    const el = ref.current
    if (!launched || !el || reduce) return
    const CELL = 4
    const S = 4 // canvas px per cell (the mask is drawn at full size)
    const cols = Math.ceil(el.offsetWidth / CELL)
    const rows = Math.ceil(el.offsetHeight / CELL)
    const canvas = document.createElement('canvas')
    canvas.width = cols * S
    canvas.height = rows * S
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const at = Float32Array.from({ length: cols * rows }, (_, i) => Math.random() * 0.45 + ((i % cols) / cols) * 0.55)
    const mask = (url: string) => Object.assign(el.style, { maskImage: url, WebkitMaskImage: url })
    Object.assign(el.style, { maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' })
    const draw = (p: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#000'
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (at[y * cols + x] < p) ctx.fillRect(x * S, y * S, S, S)
      mask(`url(${canvas.toDataURL()})`)
    }
    draw(0) // before the first paint: nothing shows yet
    // Stepped (24 states over 0.9s), not every frame: each state encodes the mask as a PNG, which is
    // costly at this size, and a pixel build-up reads well in steps anyway.
    let last = -1
    const run = animate(0, 1, {
      duration: 0.9,
      ease: 'linear',
      onUpdate: (v) => {
        const k = Math.ceil(v * 24)
        if (k !== last) draw((last = k) / 24 + 0.001)
      },
      onComplete: () => mask(''),
    })
    return () => {
      run.stop()
      mask('')
    }
  }, [launched, reduce])
  return (
        <footer
          ref={box}
          aria-label="Contact"
          // A screen tall, its content at the bottom, the rocket's sky above (clipped: its flight
          // runs past the edges).
          className="relative flex h-svh flex-col justify-end overflow-clip px-[clamp(20px,6.67vw,96px)]"
          style={{ fontFamily: SANS }}
        >
          {/* First a rocket crosses the sky from left to right, leaving a trail, and the text comes up
              behind it; then it comes back round and floats in the sky above. */}
          {show && <RocketFlight reduce={reduce} lane={lane} dock={dock} onLaunched={onLaunched} />}
          <div
            ref={ref}
            className={`relative mx-auto w-full pb-[clamp(32px,6vh,56px)] ${launched ? '' : 'pointer-events-none'}`}
            style={{ maxWidth: FOOTER_WIDTH, opacity: launched ? 1 : 0 }}
          >
          <div className="grid gap-y-10 text-[14px] md:grid-cols-[1fr_auto] md:gap-x-10">
            {/* The invitation, where the logo used to be: the big line is the email link. */}
            <div style={{ fontFamily: SERIF }}>
              <h2 className="text-[clamp(20px,1.7vw,26px)] leading-none text-[#fafafa]">Want to build something?</h2>
              <a
                ref={talk}
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-4 inline-block text-[clamp(64px,7.8vw,124px)] leading-[1] tracking-[-0.01em] text-[#fafafa] underline decoration-white/0 decoration-1 underline-offset-[10px] transition-colors hover:decoration-white/40"
              >
                Let’s talk.
              </a>
            </div>
            {/* The links at the right: Website, Socials and Contact side by side (on phones Contact goes under). */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:flex md:gap-x-[clamp(48px,6.4vw,120px)]">
            {FOOTER_COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title} className={col.title === 'Contact' ? 'col-span-2' : undefined}>
                <p className="text-[clamp(20px,1.7vw,26px)] leading-none text-[#fafafa]" style={{ fontFamily: SERIF }}>
                  {col.title}
                </p>
                <ul className="mt-5 flex flex-col gap-[clamp(12px,1.1vw,18px)]">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a
                        href={l.href}
                        {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                        className="text-[clamp(16px,1.25vw,19px)] font-medium text-[#fafafa] transition-opacity hover:opacity-70"
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            </div>
          </div>
          {/* The sign-off, small, at the left. */}
          <p className="mt-[clamp(56px,12vh,120px)] text-[13px] text-[#fafafa]">© Bruno Paradas, 2026</p>
          </div>
        </footer>
  )
}

/**
 * A rocket crossing the footer's sky, left to right along a gentle arc: drawn in the globe's halftone
 * dots (rocket-art.ts, its flame flickering), a trail of dots behind it fading out some 460px back.
 * Off the right edge, its trail fades; then it comes back up from below and slows into the open sky
 * at the right (`dock`), where it floats, bobbing and rocking lightly. On phones it just goes.
 */
function RocketFlight({
  reduce,
  lane,
  dock,
  onLaunched,
}: {
  reduce: boolean
  lane: () => number
  dock: () => { x: number; y: number }
  onLaunched: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const route = useRef<SVGPathElement>(null) // the arc, measured once
  const zig = useRef<SVGPathElement>(null) // the arc with a gentle zig-zag: the rocket's real way
  const trail = useRef<SVGSVGElement>(null)
  const dots = useRef<SVGPathElement>(null)
  const reveal = useRef<SVGPathElement>(null)
  const ship = useRef<HTMLCanvasElement>(null)
  const tail = useRef<SVGLinearGradientElement>(null)
  const [{ w, h }] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  // Along the footer text's line ("Let's talk."), set once the page has laid it out.
  const [y] = useState(() => h * 0.7)
  const d = `M -120 ${y + 26} Q ${w * 0.5} ${y - 34} ${w + 160} ${y}`
  useEffect(() => {
    const arc = route.current
    const path = zig.current
    const canvas = ship.current
    if (reduce) return void onLaunched()
    if (!arc || !path || !dots.current || !reveal.current || !canvas || !tail.current) return
    const ly = lane()
    arc.setAttribute('d', `M -120 ${ly + 26} Q ${w * 0.5} ${ly - 34} ${w + 160} ${ly}`)
    // The way it flies: the arc, swaying either side of it (about 12px, three times across).
    const arcLen = arc.getTotalLength()
    const pts: string[] = []
    for (let i = 0; i <= 240; i++) {
      const k = i / 240
      const p = arc.getPointAtLength(k * arcLen)
      const q = arc.getPointAtLength(Math.min(arcLen, k * arcLen + 1))
      const nx = -(q.y - p.y)
      const ny = q.x - p.x
      const n = Math.hypot(nx, ny) || 1
      const off = 12 * Math.sin(k * Math.PI * 2 * 3)
      pts.push(`${(p.x + (nx / n) * off).toFixed(1)} ${(p.y + (ny / n) * off).toFixed(1)}`)
    }
    const wiggly = `M ${pts.join(' L ')}`
    ;[path, dots.current, reveal.current].forEach((el) => el.setAttribute('d', wiggly))
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(ROCKET_W * dpr)
    canvas.height = Math.round(ROCKET_H * dpr)
    const len = path.getTotalLength()
    Object.assign(reveal.current.style, { strokeDasharray: `${len} ${len}`, strokeDashoffset: `${len}` })
    const TAIL = 460
    const t0 = performance.now()
    let told = false
    const flight = animate(0, 1, {
      duration: 2.2,
      delay: 0.05,
      ease: [0.4, 0, 0.3, 1],
      onUpdate: (v) => {
        // A good way across: the text materializes behind it (and the planet comes in).
        if (!told && v > 0.15) {
          told = true
          onLaunched()
        }
        const at = v * len
        const p = path.getPointAtLength(at)
        const q = path.getPointAtLength(Math.min(len, at + 6))
        const angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
        canvas.style.transform = `translate(${p.x - ROCKET_PIVOT.x}px, ${p.y - ROCKET_PIVOT.y}px) rotate(${angle}deg)`
        drawRocket(canvas, (performance.now() - t0) / 1000)
        if (reveal.current) reveal.current.style.strokeDashoffset = `${len - at}`
        tail.current?.setAttribute('x1', `${p.x - TAIL}`)
        tail.current?.setAttribute('x2', `${p.x - 40}`)
      },
    })
    // On the way back the rocket is mirrored (it faces left) and grows to BIG: placed by its pivot,
    // `angle` the way its nose points on screen, `s` its size.
    const BIG = 2.8
    const place = (x: number, y: number, angle: number, s: number) => {
      canvas.style.transform = `translate(${x - ROCKET_PIVOT.x}px, ${y - ROCKET_PIVOT.y}px) scale(${-s}, ${s}) rotate(${180 - angle}deg)`
      drawRocket(canvas, (performance.now() - t0) / 1000, BIG)
    }
    let back: ReturnType<typeof animate> | null = null
    let raf = 0
    let gone = false
    flight.then(() => {
      if (gone) return
      // Phones: no open sky to come back to; it just goes.
      if (window.innerWidth < 640) return box.current && animate(box.current, { opacity: 0 }, { duration: 1.2, ease: 'easeOut' })
      if (trail.current) animate(trail.current, { opacity: 0 }, { duration: 1.2, ease: 'easeOut' })
      // The way back: up from below the screen, to the right of its spot, curving in so it arrives
      // nose up and to the left, slowing right down and growing as if coming closer.
      // Drawn finer for its big size (the bitmap BIG times over; drawRocket keeps the dots' size).
      canvas.width = Math.round(ROCKET_W * dpr * BIG)
      canvas.height = Math.round(ROCKET_H * dpr * BIG)
      const end = dock()
      const p0 = { x: end.x + 320, y: h + 260 }
      const c = { x: end.x + 140, y: end.y + 190 }
      const at = (k: number) => ({
        x: (1 - k) * (1 - k) * p0.x + 2 * (1 - k) * k * c.x + k * k * end.x,
        y: (1 - k) * (1 - k) * p0.y + 2 * (1 - k) * k * c.y + k * k * end.y,
      })
      const heading = (k: number) => {
        const dx = 2 * (1 - k) * (c.x - p0.x) + 2 * k * (end.x - c.x)
        const dy = 2 * (1 - k) * (c.y - p0.y) + 2 * k * (end.y - c.y)
        return (Math.atan2(dy, dx) * 180) / Math.PI
      }
      const rest = heading(1)
      back = animate(0, 1, {
        duration: 1.4,
        delay: 0.1,
        ease: [0.2, 0.7, 0.2, 1],
        onUpdate: (k) => {
          const p = at(k)
          place(p.x, p.y, heading(k), 1 + (BIG - 1) * Math.min(1, k * 1.15))
        },
      })
      back.then(() => {
        if (gone) return
        // Floating: a slow bob up and down and a little rock, the flame still flickering.
        const s0 = performance.now()
        const float = () => {
          const t = (performance.now() - s0) / 1000
          const ease = Math.min(1, t / 1.5) // grows in from still, no jolt
          place(end.x + ease * 5 * Math.sin(t * 0.7), end.y + ease * 12 * Math.sin(t * 1.3), rest + ease * 3 * Math.sin(t * 0.9), BIG)
          raf = requestAnimationFrame(float)
        }
        raf = requestAnimationFrame(float)
      })
    })
    return () => {
      gone = true
      flight.stop()
      back?.stop()
      cancelAnimationFrame(raf)
    }
  }, [reduce, d]) // eslint-disable-line react-hooks/exhaustive-deps -- `onLaunched` is called once per flight
  if (reduce) return null
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-0">
      <svg ref={trail} className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <linearGradient ref={tail} id="rocket-tail" gradientUnits="userSpaceOnUse" x1={-500} x2={-80} y1={0} y2={0}>
            <stop offset="0" stopColor="#fafafa" stopOpacity="0" />
            <stop offset="1" stopColor="#fafafa" stopOpacity="0.9" />
          </linearGradient>
          {/* The trail shows only as far as the rocket has flown. */}
          <mask id="rocket-reveal" maskUnits="userSpaceOnUse" x={-200} y={-200} width={w + 400} height={h + 400}>
            <path ref={reveal} d={d} fill="none" stroke="#fff" strokeWidth={14} style={{ strokeDasharray: '0 99999' }} />
          </mask>
        </defs>
        <path ref={route} d={d} fill="none" stroke="none" />
        <path ref={zig} d={d} fill="none" stroke="none" />
        {/* The trail as a line of dots, like the rest of the illustration: puffs of exhaust. */}
        <path ref={dots} d={d} fill="none" stroke="url(#rocket-tail)" strokeWidth={3.2} strokeLinecap="round" strokeDasharray="0.01 7" mask="url(#rocket-reveal)" />
      </svg>
      {/* The rocket, drawn in halftone dots (rocket-art.ts); placed and turned along the path. */}
      <canvas
        ref={ship}
        className="absolute top-0 left-0"
        style={{ width: ROCKET_W, height: ROCKET_H, transformOrigin: `${ROCKET_PIVOT.x}px ${ROCKET_PIVOT.y}px`, transform: 'translate(-400px, -400px)' }}
      />
    </div>
  )
}

/** Fades its text slowly down and back up, over and over (held still with reduced motion). */
function Breathe({ children, reduce }: { children: React.ReactNode; reduce: boolean }) {
  return (
    <motion.span
      className="inline-block"
      animate={reduce ? undefined : { opacity: [1, 0.25, 1] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
    >
      {children}
    </motion.span>
  )
}

/** The globe's places are steps 1 to WORK - 1 (0 is the intro). */
const onGlobe = (s: number) => s >= 1 && s < WORK

/**
 * Previous / Next on the globe, like a game's prompt: big white text and a keycap with the arrow
 * key (phones: a plain arrow), its arrow nudging outward over and over (index.css, place-nudge).
 * Each press (`kick`, a click or the arrow key) pushes the key down, squashes the button and
 * bursts a few dots out of it; `idle` (sitting on a place a while) makes Next pulse, "press start".
 */
function PlaceButton({
  side,
  onClick,
  kick,
  idle = false,
  reduce,
  children,
}: {
  side: 'left' | 'right'
  onClick: () => void
  kick: number
  idle?: boolean
  reduce: boolean
  children: React.ReactNode
}) {
  const left = side === 'left'
  const dir = left ? -1 : 1
  const button = useRef<HTMLButtonElement>(null)
  const cap = useRef<HTMLSpanElement>(null)
  // Each press: the button squashes and springs back, the key goes down and comes up (in place, so
  // focus stays on the button).
  useEffect(() => {
    if (!kick || reduce) return
    if (button.current) animate(button.current, { scale: [0.9, 1] }, { type: 'spring', stiffness: 520, damping: 14 })
    if (cap.current) animate(cap.current, { y: [2, 0], borderBottomWidth: ['1px', '3px'] }, { duration: 0.22, ease: EASE })
  }, [kick, reduce])
  const nudge = (
    <span aria-hidden className="inline-block animate-[place-nudge_1.4s_ease-in-out_infinite] motion-reduce:animate-none" style={{ '--dir': dir } as React.CSSProperties}>
      {left ? '←' : '→'}
    </span>
  )
  // The keycap: pressed down for a moment on each kick, blinking white while idle.
  const key = (
    <span
      ref={cap}
      aria-hidden
      className={`grid h-[26px] min-w-[26px] place-items-center rounded-[6px] border border-b-[3px] border-white/70 text-[13px] max-md:hidden ${idle ? 'animate-[key-blink_1.6s_ease-in-out_infinite] motion-reduce:animate-none' : ''}`}
    >
      {nudge}
    </span>
  )
  return (
    <button
      ref={button}
      type="button"
      onClick={onClick}
      className={`pointer-events-auto absolute flex cursor-pointer items-center gap-2.5 py-3 text-[clamp(15px,1.15vw,18px)] leading-none font-medium tracking-[-0.01em] text-white max-md:bottom-[max(28px,env(safe-area-inset-bottom))] md:top-1/2 md:-translate-y-1/2 ${left ? 'left-[clamp(20px,5vw,88px)]' : 'right-[clamp(20px,5vw,88px)]'}`}
    >
      {/* The pulse sits on an inner box: the button's own transform is the squash. */}
      <span className={`flex items-center gap-2.5 ${idle ? 'animate-[place-pulse_1.6s_ease-in-out_infinite] motion-reduce:animate-none' : ''}`}>
        {left && key}
        {left && <span className="md:hidden">{nudge}</span>}
        {children}
        {!left && <span className="md:hidden">{nudge}</span>}
        {!left && key}
      </span>
      {/* A burst of dots out of the button's arrow end on each press. */}
      {kick > 0 && !reduce && <Burst key={kick} dir={dir} />}
    </button>
  )
}

/** Eight small dots flying out and fading, from the button's arrow end. */
function Burst({ dir }: { dir: number }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute top-1/2 ${dir > 0 ? 'right-[13px]' : 'left-[13px]'}`}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3
        const r = 20 + (i % 3) * 6
        return (
          <motion.span
            key={i}
            className="absolute -top-[2.5px] -left-[2.5px] size-[5px] rounded-full bg-white"
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * r + dir * 10, y: Math.sin(a) * r, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
          />
        )
      })}
    </span>
  )
}

/** The step past the last place: the globe leaves and the Work grid shows. */
const WORK = PLACES.length + 1
/** Then the About text. */

/** The top bar's links, all styled alike. */
const NAV: { label: string; href: string; external?: boolean }[] = [
  { label: 'Work', href: '#work' },
  { label: 'Designs', href: '#designs' },
  // About (`#about`, about-page.tsx) is built but held back for launch (Dec 7).
  { label: 'Resume', href: '#resume' },
  { label: 'Contact me', href: `mailto:${CONTACT_EMAIL}` },
]

/** The footer's columns after the logo. GitHub has no address in the site's data yet (`LINKS`). */
const FOOTER_COLUMNS = [
  {
    title: 'Website',
    links: [
      { label: 'Work', href: '#work' },
      { label: 'Designs', href: '#designs' },
      { label: 'Resume', href: '#resume' },
    ],
  },
  {
    title: 'Socials',
    links: [
      { label: 'LinkedIn', href: LINKS.linkedin },
      { label: 'GitHub', href: '#' },
      { label: 'Dribbble', href: LINKS.dribbble },
    ],
  },
  { title: 'Contact', links: [{ label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` }] },
]
/** The top bar's height, px: the About text keeps clear of it. */
const TOP_BAR = 64
/**
 * The width of the whole earth in the full view (its diameter in the focus framing: a radius of 0.4
 * of the window's height, at most 0.44 of its width): the top bar, the About text and the footer
 * share it, so everything lines up on one centred column. On smaller screens (up to ~1300px wide)
 * the column opens out to 60% of the width, at most 768px, so its side margins are a bit narrower.
 */
const EARTH_WIDTH = 'min(max(80svh, min(60vw, 768px)), 88vw, 100%)'
/** The About text: a little narrower than the column, so its bigger lines stay short. */
const ABOUT_WIDTH = `calc(${EARTH_WIDTH} * 0.84)`
/**
 * `work` is the Work page (`#work`), with a project's page over it at `#work/<slug>`; `case` is a
 * project's page opened from the home page's Work section (the globe stays under it).
 */
type Page = 'home' | 'work' | 'case' | 'designs' | 'resume'
/**
 * Where the address points: the globe (`#work` its Work section), a project's page (`#work/<slug>`),
 * Designs (`#designs`) or the Resume (`#resume`).
 */
function parseHash(): { page: Page; slug: string | null } {
  if (location.hash === '#resume') return { page: 'resume', slug: null }
  if (location.hash === '#designs') return { page: 'designs', slug: null }
  const m = location.hash.match(/^#work(?:\/([\w-]+))?$/)
  if (!m) return { page: 'home', slug: null }
  return { page: 'work', slug: m[1] && FEATURED.some((p) => p.slug === m[1]) ? m[1] : null }
}

/** The footer: a little wider than the column, so its three link groups fit side by side. */
const FOOTER_WIDTH = `min(calc(${EARTH_WIDTH} + 320px), 100%)`

const COUNTRY_NAME: Record<Country, string> = { br: 'Brazil', us: 'United States', co: 'Colombia', pl: 'Poland', gb: 'United Kingdom' }

/**
 * A pin's card (Figma 238:5248): a picture tile (Bruno's avatar, or the company's logo) and, 8–10px
 * to its right, a white card. Company cards: flag of the HQ's country, role, "City, years.", View.
 */
function PinCard({ place, docked = false }: { place: Place; docked?: boolean }) {
  // Docked (phones): a full-width row under the globe, its text free to wrap, instead of beside the pin.
  const row = docked
    ? 'flex w-full items-center [&>div:last-child]:min-w-0 [&>div:last-child]:flex-1'
    : 'absolute top-0 left-[16px] flex w-max -translate-y-1/2 items-center whitespace-nowrap'
  // A soft white stroke round each box, then the drop shadow.
  const shadow = 'shadow-[0_0_0_4px_rgba(255,255,255,0.16),0_8px_24px_rgba(0,0,0,0.25)]'
  const tile = `relative size-[52px] shrink-0 overflow-hidden rounded-[10px] bg-gradient-to-b from-[#f1f4f5] to-[#ecf1f3] ${shadow}`
  const card = `flex items-center rounded-[10px] bg-white px-[14px] py-3 ${shadow}`
  const title = 'text-[14px] leading-[17px] font-medium tracking-[-0.02em] text-[#09090b]'
  const sub = 'text-[12px] leading-[14px] tracking-[-0.02em] text-[#3f3f46]'
  if (place.kind === 'home')
    return (
      <div className={`${row} gap-1.5`} style={{ fontFamily: SANS }}>
        <div className={tile}>
          <img src="/globe/avatar.png" alt="" className="absolute top-[3.18px] left-[5.41px] h-[48.82px] w-[41.12px]" />
        </div>
        <div className={`${card} flex-col items-start gap-[3px]`}>
          <span className={title}>Bruno Paradas</span>
          <span className={sub}>Senior Product Designer & Design Engineer</span>
        </div>
      </div>
    )
  const { job, label, country, logo, freelance } = place
  return (
    <div className={`${row} gap-1.5`} style={{ fontFamily: SANS }}>
      <div className={`${tile} grid place-items-center ${place.logoScale ? 'bg-none bg-white' : ''}`}>
        {logo ? (
          <img
            src={logo}
            alt={job.company}
            className="size-full bg-white object-cover"
            style={place.logoScale ? { transform: `scale(${place.logoScale})` } : undefined}
          />
        ) : (
          <span className="text-[16px] font-medium text-[#3f3f46]" aria-label={job.company}>
            {job.company.slice(0, 2)}
          </span>
        )}
      </div>
      <div className={`${card} gap-3`}>
        <img
          src={`/globe/flags/${country}.svg`}
          alt={COUNTRY_NAME[country]}
          className="h-[16px] w-[22px] rounded-[2px] outline outline-1 -outline-offset-1 outline-black/10"
        />
        <div className="flex flex-col gap-[3px]">
          <span className={title}>
            {job.company}
            {freelance && <span className="ml-1.5 font-normal text-[#71717a]">freelance</span>}
          </span>
          {/* Role (without "freelance"/"contractor"), the place and the year it started. */}
          <span className={sub}>
            {job.role.replace(/, (freelance|contractor)$/, '')}, {label},{' '}
            {job.period.split(' — ')[0]}
          </span>
        </div>
        <span className="pl-1 text-[12px] leading-[14px] font-medium tracking-[-0.02em] text-[#2d9cdb]">View</span>
      </div>
    </div>
  )
}
