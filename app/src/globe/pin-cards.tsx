import type { CSSProperties } from 'react'
import type { Place } from './places'

/**
 * Four other looks for a pin's card, on trial (Dec 5): Bruno felt the current card (picture tile +
 * white chip with a flag) is too close to his reference. `?card=atlas|stamp|pass|log` or the switcher
 * at the bottom right picks one; `now` (the default) is the current card.
 *
 * - atlas: no box, a map label on the sky: the name in Marcellus, a spaced caps line, a leader line.
 * - stamp: a postage stamp with the company's logo, a round postmark (city, year) over its corner.
 * - pass: a boarding pass from home (GRU) to the company's city, with a tear-off stub.
 * - log: a mission readout: coordinates, name, role and year in mono, salmon corner brackets.
 */
export type CardStyle = 'now' | 'atlas' | 'stamp' | 'pass' | 'log'
export const CARD_STYLES: { id: CardStyle; label: string }[] = [
  { id: 'now', label: 'Now' },
  { id: 'atlas', label: 'Atlas' },
  { id: 'stamp', label: 'Stamp' },
  { id: 'pass', label: 'Pass' },
  { id: 'log', label: 'Log' },
]

const SERIF = "'Marcellus', Georgia, serif"
const SANS = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const MONO = "'SF Mono', ui-monospace, Menlo, monospace"
const SALMON = '#fa8072'
const INK = '#1b2440'

/** Airport codes for the pass: home, and each company's city. */
const IATA: Record<string, string> = {
  'New York': 'JFK',
  Bogotá: 'BOG',
  'São Paulo': 'GRU',
  'Bentonville, AR': 'XNA',
  Warsaw: 'WAW',
  London: 'LHR',
  'Chicago, IL': 'ORD',
  Bahia: 'SSA',
}

type Info = { name: string; role: string; city: string; year: string; logo?: string; logoScale?: number; lat: number; lng: number; home: boolean }

function info(place: Place): Info {
  if (place.kind === 'home')
    return { name: 'Bruno Paradas', role: 'Product Designer & Design Engineer', city: 'São Paulo', year: 'Home', logo: '/globe/avatar.png', lat: place.at.lat, lng: place.at.lng, home: true }
  return {
    name: place.job.company,
    role: place.job.role.replace(/, (freelance|contractor)$/, ''),
    city: place.label,
    year: place.job.period.split(' — ')[0],
    logo: place.logo,
    logoScale: place.logoScale,
    lat: place.at.lat,
    lng: place.at.lng,
    home: false,
  }
}

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`
/** Text over the globe stays readable: a soft dark halo. */
const halo: CSSProperties = { textShadow: '0 1px 2px rgba(0,0,0,0.55), 0 0 18px rgba(4,8,24,0.75)' }

export function PinCardAlt({ place, look }: { place: Place; look: Exclude<CardStyle, 'now'> }) {
  const p = info(place)
  if (look === 'atlas') return <Atlas p={p} />
  if (look === 'stamp') return <Stamp p={p} />
  if (look === 'pass') return <Pass p={p} />
  return <Log p={p} />
}

function Atlas({ p }: { p: Info }) {
  return (
    <div className="absolute top-0 left-0 flex w-max items-start whitespace-nowrap" style={{ fontFamily: SANS }}>
      {/* The leader line, from the pin up and out to the label. */}
      <svg width="56" height="34" viewBox="0 0 56 34" className="-mt-[33px] shrink-0 overflow-visible" aria-hidden>
        <path d="M0 33 L22 1 H56" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
      </svg>
      <div className="-mt-[52px] pl-2.5 text-white" style={halo}>
        <div className="text-[30px] leading-none tracking-[-0.01em]" style={{ fontFamily: SERIF }}>
          {p.name}
        </div>
        <div className="mt-2.5 text-[10.5px] leading-none font-medium tracking-[0.2em] text-white/75 uppercase">
          {p.city} · {p.year} · {p.role}
        </div>
        {!p.home && (
          <div className="mt-3 text-[12px] leading-none font-medium" style={{ color: SALMON }}>
            View project →
          </div>
        )}
      </div>
    </div>
  )
}

function Stamp({ p }: { p: Info }) {
  const paper = '#f7f2e8'
  return (
    <div className="absolute top-0 left-[18px] flex w-max -translate-y-1/2 items-center gap-4 whitespace-nowrap" style={{ fontFamily: SANS }}>
      <div className="relative -rotate-[4deg] drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
        {/* Perforated edge: a paper border with round bites taken out every 8px. */}
        <div className="p-[5px]" style={{ background: `radial-gradient(circle, transparent 2.6px, ${paper} 3px) -4px -4px / 8px 8px` }}>
          <div className="flex h-[92px] w-[76px] flex-col items-center justify-between border border-[#1b2440]/25 p-1.5" style={{ background: paper }}>
            <div className="grid size-[50px] place-items-center overflow-hidden bg-white">
              {p.logo && <img src={p.logo} alt="" className="size-full object-cover" style={p.logoScale ? { transform: `scale(${p.logoScale})` } : undefined} />}
            </div>
            <div className="w-full text-center">
              <div className="truncate text-[8px] leading-tight font-semibold tracking-[0.12em] uppercase" style={{ color: INK }}>
                {p.name}
              </div>
              <div className="text-[11px] leading-tight" style={{ fontFamily: SERIF, color: INK }}>
                {p.year}
              </div>
            </div>
          </div>
        </div>
        {/* The postmark over its top right corner: the city round a ring, wavy cancel lines. */}
        <svg width="78" height="78" viewBox="0 0 78 78" className="absolute -top-5 -right-12 rotate-[14deg]" aria-hidden style={{ color: 'rgba(250,250,250,0.85)' }}>
          <defs>
            <path id={`ring-${p.name}`} d="M39 39 m-26 0 a26 26 0 1 1 52 0 a26 26 0 1 1 -52 0" />
          </defs>
          <circle cx="39" cy="39" r="33" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="39" cy="39" r="19" fill="none" stroke="currentColor" strokeWidth="1" />
          <text fontSize="7.5" letterSpacing="1.6" fill="currentColor" fontFamily={SANS} fontWeight="600">
            <textPath href={`#ring-${p.name}`}>{`${p.city.toUpperCase()} · ${p.home ? 'BRAZIL' : 'HQ'} ·`}</textPath>
          </text>
          <text x="39" y="43" textAnchor="middle" fontSize="11" fill="currentColor" fontFamily={SERIF}>
            {p.year}
          </text>
          <path d="M70 30 q6 -4 12 0 t12 0 M70 39 q6 -4 12 0 t12 0 M70 48 q6 -4 12 0 t12 0" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </div>
      <div className="mt-2 pl-10 text-white" style={halo}>
        <div className="text-[22px] leading-none" style={{ fontFamily: SERIF }}>
          {p.name}
        </div>
        <div className="mt-1.5 text-[12px] leading-none text-white/75">{p.role}</div>
        {!p.home && (
          <div className="mt-2.5 text-[12px] leading-none font-medium" style={{ color: SALMON }}>
            View →
          </div>
        )}
      </div>
    </div>
  )
}

function Pass({ p }: { p: Info }) {
  const to = IATA[p.city] ?? p.city.slice(0, 3).toUpperCase()
  const label = 'text-[8.5px] leading-none font-semibold tracking-[0.14em] uppercase text-[#7a8297]'
  // The notches at each end of the tear line: two round bites out of the ticket (a mask, so the
  // globe shows through them).
  const bite = (y: string) => `radial-gradient(circle 7px at calc(100% - 64px) ${y}, transparent 97%, #000 100%)`
  const mask: CSSProperties = { maskImage: `${bite('0')}, ${bite('100%')}`, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }
  return (
    <div className="absolute top-0 left-[18px] flex w-max -translate-y-1/2 drop-shadow-[0_8px_20px_rgba(0,0,0,0.4)]" style={{ fontFamily: SANS }}>
      <div className="flex rounded-[10px] bg-[#fbfaf7]" style={mask}>
        <div className="flex flex-col gap-2.5 py-3 pr-4 pl-4">
          <div className="flex items-center justify-between gap-6">
            <span className={label}>Boarding pass</span>
            <span className="text-[11px] leading-none font-semibold" style={{ color: INK }}>
              {p.name}
            </span>
          </div>
          <div className="flex items-center gap-3 leading-none font-semibold tracking-[-0.01em]" style={{ color: INK }}>
            <span className="text-[26px]">GRU</span>
            <svg width="44" height="10" viewBox="0 0 44 10" aria-hidden>
              <path d="M0 5 H40 M35 1 L40 5 L35 9" fill="none" stroke={SALMON} strokeWidth="1.5" />
            </svg>
            <span className="text-[26px]">{p.home ? 'GRU' : to}</span>
          </div>
          <div className="flex gap-5">
            {[
              ['Passenger', 'B. Paradas'],
              ['Role', p.role],
              [p.home ? 'Since' : 'Year', p.home ? '1990s' : p.year],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1">
                <span className={label}>{k}</span>
                <span className="text-[11.5px] leading-none font-medium whitespace-nowrap" style={{ color: INK }}>
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>
        {/* The stub, past a dashed tear line with a notch at each end. */}
        <div className="flex w-[64px] flex-col items-center justify-center gap-2 border-l border-dashed border-[#1b2440]/25">
          {p.logo && <img src={p.logo} alt="" className="size-[26px] rounded-[6px] object-cover" />}
          <span className="text-[11px] leading-none font-semibold" style={{ color: SALMON }}>
            {p.home ? 'Home' : 'View'}
          </span>
        </div>
      </div>
    </div>
  )
}

function Log({ p }: { p: Info }) {
  const corner = 'absolute size-[8px] border-[#fa8072]'
  return (
    <div className="absolute top-0 left-0 flex w-max -translate-y-1/2 items-center whitespace-nowrap" style={{ fontFamily: MONO }}>
      <span className="h-px w-[26px] bg-white/60" aria-hidden />
      <div className="relative ml-2 bg-[#070b1c]/55 px-3.5 py-3 backdrop-blur-md">
        <span className={`${corner} top-0 left-0 border-t border-l`} />
        <span className={`${corner} top-0 right-0 border-t border-r`} />
        <span className={`${corner} bottom-0 left-0 border-b border-l`} />
        <span className={`${corner} right-0 bottom-0 border-r border-b`} />
        <div className="text-[10px] leading-none tracking-[0.06em] text-white/55">
          ▸ {coord(p.lat, 'N', 'S')} {coord(p.lng, 'E', 'W')}
        </div>
        <div className="mt-2.5 text-[15px] leading-none font-medium tracking-[0.08em] text-white uppercase">{p.name}</div>
        <div className="mt-2 text-[10.5px] leading-none tracking-[0.06em] text-white/70 uppercase">
          {p.role} · {p.city} · {p.year}
        </div>
        {!p.home && (
          <div className="mt-3 text-[10.5px] leading-none tracking-[0.12em]" style={{ color: SALMON }}>
            [ VIEW ]
          </div>
        )}
      </div>
    </div>
  )
}
