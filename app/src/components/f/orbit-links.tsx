import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'
import { cn } from '@/lib/utils'
import { GUTTER } from './option'

/**
 * Links, as a small solar system (after shaahid.in's link grid and his orbiting work ring): an
 * "up" circle in the middle that goes back to the top, three tilted orbits drawn as hairlines, and
 * the links as solid pastel circles, two per orbit. Circles behind the middle are smaller and
 * dimmer, so the plane reads as tilted. Nothing orbits: the circles hold still where they are
 * placed and only fade in, one after another, the first time the section shows.
 */
type Planet = { label: string; href: string; external?: boolean; color: string; size: number; orbit: 0 | 1 | 2 }

const PLANETS: Planet[] = [
  // TODO(Bruno): "designs" has no page of its own yet, so it goes to Featured work for now.
  { label: 'contact', href: '#contact', color: '#ffd8a8', size: 100, orbit: 0 },
  { label: 'email', href: `mailto:${CONTACT_EMAIL}`, color: '#ffb3c7', size: 96, orbit: 0 },
  { label: 'resume', href: LINKS.resume, external: true, color: '#a8dcff', size: 108, orbit: 1 },
  { label: 'linkedin', href: LINKS.linkedin, external: true, color: '#a9efc9', size: 112, orbit: 1 },
  { label: 'designs', href: '#work', color: '#c9b8ff', size: 120, orbit: 2 },
  { label: 'dribbble', href: LINKS.dribbble, external: true, color: '#f1f2a8', size: 106, orbit: 2 },
]

// Radius as a share of the outer orbit, and where its first planet sits (radians; the second
// is opposite it).
const ORBITS = [
  { r: 0.42, phase: 0.5 },
  { r: 0.71, phase: 2.1 },
  { r: 1, phase: 3.4 },
]
const PLANE_TILT = (-9 * Math.PI) / 180 // the whole plane leans a little

export function OrbitLinks() {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const ringRefs = useRef<(SVGEllipseElement | null)[]>([])
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const cos = Math.cos(PLANE_TILT)
    const sin = Math.sin(PLANE_TILT)
    // Lay everything out for the current size (again on resize).
    const layout = () => {
      const w = stage.clientWidth
      const h = stage.clientHeight
      const narrow = w < 700
      const squash = narrow ? 0.72 : 0.42 // how flat the orbits look (1 = seen from above)
      const k = Math.max(0.5, Math.min(1, w / 1200)) // circle size factor
      const edge = 60 * k // room for the circles at the ends
      const R = Math.min(w / 2 - edge - 8, (h / 2 - edge) / squash, 420 * k) // outer orbit, px
      ORBITS.forEach((o, i) => {
        const ring = ringRefs.current[i]
        if (!ring) return
        ring.setAttribute('rx', String(R * o.r))
        ring.setAttribute('ry', String(R * o.r * squash))
      })
      PLANETS.forEach((p, i) => {
        const el = itemRefs.current[i]
        if (!el) return
        const o = ORBITS[p.orbit]
        const second = PLANETS.findIndex((q) => q.orbit === p.orbit) !== i
        const a = o.phase + (second ? Math.PI : 0)
        const ex = Math.cos(a) * R * o.r
        const ey = Math.sin(a) * R * o.r * squash
        const x = ex * cos - ey * sin
        const y = ex * sin + ey * cos
        const depth = (Math.sin(a) + 1) / 2 // 0 behind, 1 in front
        const labelW = el.querySelector('span')?.offsetWidth ?? 0 // the circle grows to fit its label
        const size = Math.max(p.size * k, labelW + (narrow ? 12 : 26))
        const s = narrow ? 0.7 + 0.22 * depth : 0.74 + 0.26 * depth
        el.style.width = `${size}px`
        el.style.height = `${size}px`
        el.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0) scale(${s})`
        el.style.filter = `brightness(${0.72 + 0.28 * depth})`
        // In front of the "up" circle (z 50) only on the near half.
        el.style.zIndex = String(Math.round(depth * 100))
      })
    }
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(stage)
    document.fonts?.ready.then(layout).catch(() => {})
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        setShown(true)
        io.disconnect()
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    io.observe(stage)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  const circle =
    'grid size-full place-items-center rounded-full text-center font-mono text-[10px] lowercase tracking-[0.02em] outline-none transition-[scale] duration-300 hover:scale-[1.08] focus-visible:ring-2 focus-visible:ring-fg focus-visible:ring-offset-4 focus-visible:ring-offset-bg md:text-[13px]'

  return (
    <section id="links" aria-label="Links" className={cn('pb-[14vh] pt-[10vh]', GUTTER)}>
      <div
        ref={stageRef}
        className="relative mx-auto h-[min(74vh,42rem)] w-full max-w-[84rem] max-md:h-[min(110vw,28rem)]"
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
                className="text-fg/[0.13]"
              />
            ))}
          </g>
        </svg>

        {/* The sun: back to the top. */}
        <a
          href="#top"
          data-cursor="link"
          aria-label="Back to the top"
          className={cn(
            circle,
            'absolute left-1/2 top-1/2 z-[50] size-[84px] -translate-x-1/2 -translate-y-1/2 bg-fg text-bg shadow-[0_0_30px_6px_rgb(232_238_248/0.18),0_0_90px_24px_rgb(91_134_255/0.14)] max-md:size-[54px]',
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
              className="absolute left-0 top-0 transition-opacity duration-700 ease-out"
              style={{ opacity: shown || reduce ? 1 : 0, transitionDelay: reduce ? '0ms' : `${120 + i * 90}ms` }}
            >
              <a
                href={p.href}
                {...(p.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                data-cursor="link"
                className={cn(circle, 'text-[#0b0d12]')}
                style={{ background: p.color }}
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
