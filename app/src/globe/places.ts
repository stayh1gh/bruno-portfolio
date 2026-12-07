import { CAREER, type Job } from '@/data'
import { HOME, type LatLng } from './geo'

/** Countries with a flag in `public/globe/flags/`. */
export type Country = 'br' | 'us' | 'co' | 'pl' | 'gb'

/**
 * Where each company is headquartered (pins mark HQs, not where Bruno worked from), and the place
 * name its card shows (Bruno's wording). A company not listed here gets no pin.
 */
const HQ: Record<string, { label: string; country: Country; at: LatLng; freelance?: boolean }> = {
  BuzzFeed: { label: 'New York', country: 'us', at: { lat: 40.741, lng: -73.99 } },
  'Katapult Labs': { label: 'Bogotá', country: 'co', at: { lat: 4.711, lng: -74.072 }, freelance: true },
  Tribe: { label: 'Bogotá', country: 'co', at: { lat: 4.711, lng: -74.072 } },
  'frete.com': { label: 'São Paulo', country: 'br', at: { lat: -23.55, lng: -46.63 } },
  'Walmart Marketplace': { label: 'Bentonville, AR', country: 'us', at: { lat: 36.372, lng: -94.209 } },
  MillionPugs: { label: 'Warsaw', country: 'pl', at: { lat: 52.23, lng: 21.012 } },
  Smartify: { label: 'London', country: 'gb', at: { lat: 51.507, lng: -0.128 } },
  Loadsmart: { label: 'Chicago, IL', country: 'us', at: { lat: 41.878, lng: -87.63 } },
  Jusbrasil: { label: 'Bahia', country: 'br', at: { lat: -12.977, lng: -38.501 } },
}

/** Company logos, as on Bruno's LinkedIn (100px squares, full bleed: they fill the card's tile). */
const LOGO: Record<string, string> = {
  BuzzFeed: '/globe/logos/buzzfeed.jpg',
  'Katapult Labs': '/globe/logos/katapult.jpg',
  'Walmart Marketplace': '/globe/logos/walmart.jpg',
  MillionPugs: '/globe/logos/millionpugs.jpg',
  Tribe: '/globe/logos/tribe.jpg',
  Smartify: '/globe/logos/smartify.jpg',
  'frete.com': '/globe/logos/frete.jpg',
  Loadsmart: '/globe/logos/loadsmart.jpg',
  Jusbrasil: '/globe/logos/jusbrasil.jpg',
}

/** Logos whose mark nearly fills its square, drawn smaller on a white tile to sit like the rest. */
const LOGO_SCALE: Record<string, number> = { Loadsmart: 0.68 }

export type Place =
  | { kind: 'home'; at: LatLng }
  | { kind: 'job'; at: LatLng; label: string; country: Country; job: Job; logo?: string; logoScale?: number; freelance?: boolean }

/** Every pin on the globe: home first, then the jobs newest → oldest (the order of `CAREER`). */
export const PLACES: Place[] = [
  { kind: 'home', at: HOME },
  ...CAREER.flatMap((job): Place[] => {
    const hq = HQ[job.company]
    return hq ? [{ kind: 'job', ...hq, job, logo: LOGO[job.company], logoScale: LOGO_SCALE[job.company] }] : []
  }),
]
