import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { CONTACT_EMAIL, FEATURED, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { GUTTER } from './option'

/**
 * Links, as a small planet system (after shaahid.in's link grid and his orbiting work ring): a
 * glowing dot in the middle, three tilted orbits drawn as hairlines, and every link a circle
 * travelling slowly along one of them. Circles behind the dot are smaller and dimmer, so the
 * plane reads as tilted. Pointing at (or tabbing to) a circle stops the system; it starts again
 * after. Reduced motion: the circles stay where they start.
 */
type Planet = { label: string; href: string; external?: boolean; orbit: 0 | 1 | 2 }

const PLANETS: Planet[] = [
  { label: 'work', href: '#work', orbit: 0 },
  { label: 'about', href: '#about', orbit: 0 },
  { label: 'email', href: `mailto:${CONTACT_EMAIL}`, orbit: 1 },
  { label: 'linkedin', href: LINKS.linkedin, external: true, orbit: 1 },
  { label: 'résumé', href: LINKS.resume, external: true, orbit: 1 },
  ...FEATURED.filter((p) => p.href).map((p) => ({ label: p.client.toLowerCase(), href: p.href!, orbit: 2 as const })),
]

// Radius as a share of the outer orbit, circle size in px at full width, seconds per turn.
const ORBITS = [
  { r: 0.4, size: 112, period: 80, phase: 0.3 },
  { r: 0.7, size: 100, period: 120, phase: 1.4 },
  { r: 1, size: 88, period: 170, phase: 2.2 },
]
const PLANE_TILT = (-9 * Math.PI) / 180 // the whole plane leans a little

export function OrbitLinks() {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const ringRefs = useRef<(SVGEllipseElement | null)[]>([])
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const hold = useRef(false)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let w = 0
    let h = 0
    let R = 0 // outer orbit radius, px
    let squash = 0.36 // how flat the orbits look (1 = seen from above)
    let k = 1 // circle size factor
    let compact = false // phones: only the two inner orbits (the case studies are in Featured work above)
    const radius = (orbit: number) => (compact ? [0.52, 1, 1][orbit] : ORBITS[orbit].r)
    const labelW: number[] = [] // each label's width, so its circle can grow to fit it
    const measure = () => {
      itemRefs.current.forEach((el, i) => {
        labelW[i] = el?.querySelector('span')?.offsetWidth ?? 0
      })
      w = stage.clientWidth
      h = stage.clientHeight
      const narrow = w < 700
      compact = narrow
      squash = narrow ? 0.62 : 0.36
      k = Math.max(0.66, Math.min(1, w / 1200))
      const edge = compact ? 46 : (ORBITS[2].size * k) / 2 // room for the outer circles
      R = Math.min(w / 2 - edge - 8, (h / 2 - edge) / squash)
      ORBITS.forEach((_, i) => {
        const ring = ringRefs.current[i]
        if (!ring) return
        ring.style.display = compact && i === 2 ? 'none' : ''
        ring.setAttribute('rx', String(R * radius(i)))
        ring.setAttribute('ry', String(R * radius(i) * squash))
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)

    // Mouse: the system leans a few px toward the pointer.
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

    const perOrbit = [0, 1, 2].map((o) => PLANETS.filter((p) => p.orbit === o))
    const cos = Math.cos(PLANE_TILT)
    const sin = Math.sin(PLANE_TILT)
    let t = 0
    let rate = 1
    let seenAt = -1
    let last = performance.now()
    const place = (now: number) => {
      PLANETS.forEach((p, i) => {
        const el = itemRefs.current[i]
        if (!el) return
        el.style.display = compact && p.orbit === 2 ? 'none' : ''
        if (compact && p.orbit === 2) return
        if (!labelW[i]) labelW[i] = el.querySelector('span')?.offsetWidth ?? 0 // was hidden when measured
        const o = ORBITS[p.orbit]
        const r = radius(p.orbit)
        const list = perOrbit[p.orbit]
        const j = list.indexOf(p)
        const a = o.phase + (j / list.length) * Math.PI * 2 + (t / o.period) * Math.PI * 2
        const ex = Math.cos(a) * R * r
        const ey = Math.sin(a) * R * r * squash
        const x = ex * cos - ey * sin + lx
        const y = ex * sin + ey * cos + ly
        const depth = (Math.sin(a) + 1) / 2 // 0 behind, 1 in front
        const size = Math.max(o.size * k, labelW[i] + 22)
        const s = 0.72 + 0.28 * depth
        // Arrive one by one when the section first shows.
        const since = seenAt < 0 ? 0 : (now - seenAt - i * 70) / 900
        const show = reduce ? 1 : Math.max(0, Math.min(1, since))
        const ease = 1 - Math.pow(1 - show, 3)
        el.style.width = `${size}px`
        el.style.height = `${size}px`
        el.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2 + (1 - ease) * 24}px, 0) scale(${s})`
        el.style.opacity = String(ease * (0.55 + 0.45 * depth))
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
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen && seenAt < 0) seenAt = performance.now()
      if (reduce) return place(performance.now())
      if (seen && !document.hidden) start()
      else stop()
    })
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

  return (
    <section id="links" aria-label="Links" className={cn('pb-[14vh] pt-[10vh]', GUTTER)}>
      <div ref={stageRef} className="relative mx-auto h-[min(78vh,44rem)] w-full max-w-[84rem] max-md:h-[min(110vw,30rem)]">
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
                className="text-fg/[0.09]"
              />
            ))}
          </g>
        </svg>

        {/* The sun. */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-[50] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3">
          <span className="size-2.5 rounded-full bg-fg shadow-[0_0_14px_4px_rgb(232_238_248/0.45),0_0_60px_18px_rgb(91_134_255/0.18)]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">[ links ]</span>
        </div>

        <ul
          className="absolute left-1/2 top-1/2"
          onPointerOver={(e) => {
            if ((e.target as HTMLElement).closest('a')) hold.current = true
          }}
          onPointerOut={(e) => {
            if ((e.target as HTMLElement).closest('a')) hold.current = false
          }}
          onFocus={() => (hold.current = true)}
          onBlur={() => (hold.current = false)}
        >
          {PLANETS.map((p, i) => (
            <li
              key={p.label + p.href}
              ref={(el) => {
                itemRefs.current[i] = el
              }}
              className="absolute left-0 top-0 will-change-transform"
              style={{ opacity: 0 }}
            >
              <a
                href={p.href}
                {...(p.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                data-cursor="link"
                className="grid size-full place-items-center rounded-full border border-fg/[0.16] bg-[#0a0d13]/80 px-2 text-center font-mono text-[11px] lowercase tracking-[0.02em] text-fg backdrop-blur-[2px] outline-none transition-[background-color,color,border-color,scale] duration-300 hover:scale-[1.08] hover:border-fg hover:bg-fg hover:text-bg focus-visible:border-fg focus-visible:bg-fg focus-visible:text-bg md:text-[13px]"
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
