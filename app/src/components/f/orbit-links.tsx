import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { GUTTER } from './option'
import { openAbout } from '@/lib/about-open'

/**
 * Links, as a small solar system (after shaahid.in's link grid and his orbiting work ring): an
 * "up" circle in the middle that goes back to the top, three tilted orbits drawn as hairlines, and
 * the links as dark outlined circles that fill white on hover, two or three per orbit. Circles behind the middle are smaller and
 * dimmer, so the plane reads as tilted. Pointing at (or tabbing to) a circle stops the system; it
 * starts again after. Reduced motion: the circles stay where they start.
 */
type Planet = { label: string; href: string; external?: boolean; size: number; orbit: 0 | 1 | 2; onOpen?: () => void }

const PLANETS: Planet[] = [
  // TODO(Bruno): "designs" has no page of its own yet, so it goes to Featured work for now.
  { label: 'contact', href: '#contact', size: 84, orbit: 0 },
  { label: 'email', href: `mailto:${CONTACT_EMAIL}`, size: 80, orbit: 0 },
  { label: 'resume', href: LINKS.resume, external: true, size: 90, orbit: 1 },
  { label: 'linkedin', href: LINKS.linkedin, external: true, size: 94, orbit: 1 },
  { label: 'designs', href: '#work', size: 100, orbit: 2 },
  { label: 'dribbble', href: LINKS.dribbble, external: true, size: 88, orbit: 2 },
  { label: 'about', href: '?about', size: 82, orbit: 2, onOpen: openAbout },
]

// Radius as a share of the outer orbit, seconds per turn, starting angle. The planets on an orbit
// are spaced evenly around it (two opposite each other, three a third apart); inner orbits turn faster, like a real system.
const ORBITS = [
  { r: 0.36, period: 160, phase: 0.5 },
  { r: 0.67, period: 250, phase: 2.1 },
  { r: 1, period: 360, phase: 3.4 },
]
const PLANE_TILT = (-9 * Math.PI) / 180 // the whole plane leans a little

export function OrbitLinks() {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const ringRefs = useRef<(SVGEllipseElement | null)[]>([])
  const sunRef = useRef<HTMLAnchorElement>(null)
  const hold = useRef(false)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let R = 0 // ring radius, px
    let squash = 0.42 // how flat the ring looks (1 = seen from above)
    let k = 1 // circle size factor
    let narrow = false
    const labelW: number[] = [] // each label's width, so its circle can grow to fit it
    const measure = () => {
      const w = stage.clientWidth
      const h = stage.clientHeight
      narrow = w < 700
      squash = narrow ? 0.72 : 0.42
      k = Math.max(0.5, Math.min(1, w / 1200))
      const edge = 50 * k // room for the circles at the ends
      // Spread out, but kept on screen.
      R = Math.min(w / 2 - edge - 8, (h / 2 - edge) / squash, 480 * k)
      ORBITS.forEach((o, i) => {
        const ring = ringRefs.current[i]
        if (!ring) return
        ring.setAttribute('rx', String(R * o.r))
        ring.setAttribute('ry', String(R * o.r * squash))
      })
      itemRefs.current.forEach((el, i) => {
        labelW[i] = el?.querySelector('span')?.offsetWidth ?? 0
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)

    // Mouse: the ring leans a few px toward the pointer.
    let mx = 0
    let my = 0
    let lx = 0
    let ly = 0
    const onMove = (e: PointerEvent) => {
      const b = stage.getBoundingClientRect()
      mx = ((e.clientX - b.left) / b.width - 0.5) * 2
      my = ((e.clientY - b.top) / b.height - 0.5) * 2
    }
    const onLeave = () => {
      mx = 0
      my = 0
    }
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerleave', onLeave)

    const cos = Math.cos(PLANE_TILT)
    const sin = Math.sin(PLANE_TILT)
    let t = 0
    let rate = 1
    let seenAt = -1
    let last = performance.now()
    // Intro (after shaahid.in/works): the sun first, then the orbit lines, then the circles one by
    // one, each sweeping in along a spiral from outside its orbit and settling into place.
    const clamp = (v: number) => Math.max(0, Math.min(1, v))
    const since = (now: number, delay: number, dur: number) => (reduce ? 1 : seenAt < 0 ? 0 : clamp((now - seenAt - delay) / dur))
    const place = (now: number) => {
      const sun = sunRef.current
      if (sun) {
        const q = 1 - Math.pow(1 - since(now, 0, 700), 3)
        sun.style.opacity = String(q)
        sun.style.scale = q < 1 ? String(0.6 + 0.4 * q) : '' // then hover can scale it
      }
      ringRefs.current.forEach((ring, i) => {
        if (!ring) return
        const q = 1 - Math.pow(1 - since(now, 150 + i * 120, 1000), 3)
        ring.style.opacity = String(q)
        ring.setAttribute('transform', `scale(${0.82 + 0.18 * q})`) // about the orbit's centre
      })
      PLANETS.forEach((p, i) => {
        const el = itemRefs.current[i]
        if (!el) return
        const o = ORBITS[p.orbit]
        // Planets sharing an orbit are spaced evenly around it.
        const mates = PLANETS.filter((q) => q.orbit === p.orbit)
        const slot = mates.indexOf(p)
        const q = since(now, 450 + i * 140, 1700)
        const e = 1 - Math.pow(1 - q, 4) // fast in, long settle
        const a = o.phase + (slot / mates.length) * Math.PI * 2 + (t / o.period) * Math.PI * 2 - (1 - e) * 2.3
        const r = R * o.r * (1 + (1 - e) * 0.9)
        const ex = Math.cos(a) * r
        const ey = Math.sin(a) * r * squash
        const x = ex * cos - ey * sin + lx
        const y = ex * sin + ey * cos + ly
        const depth = (Math.sin(a) + 1) / 2 // 0 behind, 1 in front
        const size = Math.max(p.size * k, labelW[i] + (narrow ? 12 : 26))
        const s = (narrow ? 0.7 + 0.22 * depth : 0.74 + 0.26 * depth) * (0.55 + 0.45 * e)
        el.style.width = `${size}px`
        el.style.height = `${size}px`
        el.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0) scale(${s})`
        el.style.opacity = String(clamp(q * 3))
        el.style.filter = `brightness(${0.72 + 0.28 * depth})`
        // In front of the "up" circle (z 50) only on the near half.
        el.style.zIndex = String(Math.round(depth * 100))
      })
    }

    let raf = 0
    let running = false
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      rate += ((hold.current ? 0 : 1) - rate) * (1 - Math.pow(0.03, dt))
      t += dt * rate
      lx += (mx * 14 - lx) * (1 - Math.pow(0.05, dt))
      ly += (my * 10 - ly) * (1 - Math.pow(0.05, dt))
      place(now)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    let seen = false
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting
        // The intro starts once a good part of the system is on screen.
        if (e.intersectionRatio >= 0.35 && seenAt < 0) seenAt = performance.now()
      if (reduce) return place(performance.now())
        if (seen && !document.hidden) start()
        else stop()
      },
      { threshold: [0, 0.35] },
    )
    io.observe(stage)
    const onVis = () => (document.hidden || !seen || reduce ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    place(performance.now())
    return () => {
      stop()
      io.disconnect()
      ro.disconnect()
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [reduce])

  const circle =
    'grid size-full place-items-center rounded-full text-center font-mono text-[12px] lowercase tracking-[0.02em] outline-none transition-[scale,background-color,color,border-color] duration-300 hover:scale-[1.08] focus-visible:ring-2 focus-visible:ring-fg focus-visible:ring-offset-4 focus-visible:ring-offset-bg md:text-[16px]'

  return (
    <section id="links" aria-label="Links" className={cn('overflow-x-clip pb-[12vh] pt-[14vh]', GUTTER)}>
      <div
        ref={stageRef}
        className="relative mx-auto h-[min(64vh,36rem)] w-full max-w-[72rem] max-md:h-[min(96vw,24rem)]"
        onPointerOver={(e) => {
          if ((e.target as HTMLElement).closest('li a')) hold.current = true
        }}
        onPointerOut={(e) => {
          if ((e.target as HTMLElement).closest('li a')) hold.current = false
        }}
        onFocus={() => (hold.current = true)}
        onBlur={() => (hold.current = false)}
      >
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <g style={{ transform: `translate(50%, 50%) rotate(${(PLANE_TILT * 180) / Math.PI}deg)` }}>
            {ORBITS.map((_, i) => (
              <ellipse
                key={i}
                ref={(el) => {
                  ringRefs.current[i] = el
                }}
                cx={0}
                cy={0}
                fill="none"
                stroke="currentColor"
                strokeWidth={1}
                opacity={0}
                className="text-fg/[0.13]"
              />
            ))}
          </g>
        </svg>

        {/* The sun: back to the top. */}
        <a
          ref={sunRef}
          href="#top"
          style={{ opacity: 0 }}
          data-cursor="link"
          aria-label="Back to the top"
          className={cn(
            circle,
            'absolute left-1/2 top-1/2 z-[50] size-[68px] -translate-x-1/2 -translate-y-1/2 bg-fg text-bg shadow-[0_0_30px_6px_rgb(232_238_248/0.18),0_0_90px_24px_rgb(91_134_255/0.14)] max-md:size-[46px]',
          )}
        >
          <span>up ↑</span>
        </a>

        <ul className="absolute left-1/2 top-1/2">
          {PLANETS.map((p, i) => (
            <li
              key={p.label}
              ref={(el) => {
                itemRefs.current[i] = el
              }}
              className="absolute left-0 top-0 will-change-transform"
              style={{ opacity: 0 }}
            >
              <a
                href={p.href}
                onClick={
                  p.onOpen &&
                  ((e) => {
                    e.preventDefault()
                    p.onOpen!()
                  })
                }
                {...(p.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                data-cursor="link"
                className={cn(circle, 'border border-fg/[0.16] bg-[#0a0d13] text-fg hover:border-fg hover:bg-fg hover:text-bg focus-visible:bg-fg focus-visible:text-bg')}
              >
                <span className="whitespace-nowrap">
                  {p.label}
                  {p.external && <span aria-hidden> ↗</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
