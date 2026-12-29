import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { animate, motion } from 'motion/react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { type Project } from '@/data'
import { CASE_STUDIES, type Figure, type Section } from '@/case-studies'
import { CardMedia } from '@/components/work'
import { FullScreen } from './full-screen'

/**
 * A project's page (Figma "Project page", 342:307): light. Back to work, the project's line in
 * Marcellus, then two columns: the story (the cover inset in a grey tile, the overview, the study's
 * film and sections) and a sticky right rail with the project's details, its tags and the live site.
 *
 * It opens from a Work card in two moves: the card's cover flies to its place on this page (centred
 * across, under the headline, at its size here) over a white veil that hides the rest of Work, and
 * stays there; then the page opens from the cover's band upward and downward (a clip), revealing
 * the headline above it. Closing plays it backwards, into the card (`phase`).
 */

const SERIF = "'Marcellus', Georgia, serif"
const UI = "'SF Pro Text', 'SF Pro', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const EASE = [0.2, 0.7, 0.2, 1] as const
const FLY = [0.76, 0, 0.24, 1] as const
/** The two moves of the open, seconds: to the middle, then the reveal. Closing is a touch quicker. */
const TO_MIDDLE = 0.75
const REVEAL = 0.9

/** `r`'s size, in the middle of the screen (smaller if the screen is too short for it). */
function middle(r: Rect): Rect {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const k = Math.min(1, (vh - 64) / r.height)
  const width = r.width * k
  const height = r.height * k
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height }
}
/** A clip that shows only the band `r` sits in, edge to edge across the screen. */
const band = (r: Rect) => `inset(${r.top}px 0px ${window.innerHeight - r.top - r.height}px 0px round 12px)`
const px = (b: Record<string, number>) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, `${v}px`]))
const OPEN_CLIP = 'inset(0px 0px 0px 0px round 0px)'
const box = (r: Rect) => ({ left: r.left, top: r.top, width: r.width, height: r.height })
const BG = '#fafafa'
const INK = '#09090b'
const VALUE = '#3f3f46'
const TILE = '#e5e5e5'
const SUBTLE = '#8a90a8'
const SALMON = '#ec7a62'

/** The `<video>` inside `el`, if its cover is a film. */
const videoOf = (el: Element | null | undefined) => el?.querySelector('video') ?? null
/** Draws `src`'s current frame on `canvas` and shows it: a still while another copy catches up. */
function still(canvas: HTMLCanvasElement, src: HTMLVideoElement | null) {
  if (!src || src.readyState < 2 || !src.videoWidth) return
  canvas.width = src.videoWidth
  canvas.height = src.videoHeight
  try {
    canvas.getContext('2d')?.drawImage(src, 0, 0)
    canvas.style.visibility = 'visible'
  } catch {
    /* a tainted frame: no still */
  }
}
/**
 * Puts `dst` at `src`'s moment and plays it; resolves once that frame is up (or after a moment).
 * The moment is read now (the card rewinds its film once the pointer leaves it) and run on from there.
 */
function follow(src: HTMLVideoElement | null, dst: HTMLVideoElement | null): Promise<void> {
  if (!src || !dst || src === dst) return Promise.resolve()
  const at = src.currentTime
  const playing = !src.paused
  const since = performance.now()
  return new Promise((done) => {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      // Wait for the frame to be painted, not just decoded.
      if ('requestVideoFrameCallback' in dst) dst.requestVideoFrameCallback(() => done())
      else requestAnimationFrame(() => requestAnimationFrame(() => done()))
    }
    setTimeout(() => {
      if (!finished) {
        finished = true
        done()
      }
    }, 450)
    const go = () => {
      dst.addEventListener('seeked', finish, { once: true })
      const t = at + (playing ? (performance.now() - since) / 1000 : 0)
      const to = dst.duration ? t % dst.duration : t
      // Already in step (a seek would only stall it for a few frames).
      if (Math.abs(dst.currentTime - to) < 0.08 && dst.paused === !playing) return finish()
      dst.currentTime = to
      if (playing) dst.play().catch(() => {})
    }
    if (dst.readyState >= 1) go()
    else dst.addEventListener('loadedmetadata', go, { once: true })
  })
}
/** The zoom a card's picture has (it grows a little under the pointer). */
const zoomOf = (el: Element | null) => {
  const m = el && getComputedStyle(el).transform.match(/^matrix\(([-\d.]+)/)
  return m ? Number(m[1]) : 1
}

export type Rect = { top: number; left: number; width: number; height: number }
export const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/** Where each project was made and what I was there (the facts row). Unknown ones are left out. */
const FACTS: Record<string, { company?: string; role?: string; team?: string; platform?: string }> = {
  reflections: { company: 'Katapult Labs', role: 'Design Engineer', team: '2 founders, 2 engineers', platform: 'Web app' },
  smartify: { company: 'Smartify', role: 'Product Designer' },
  'frete-com': { company: 'frete.com', role: 'Design System Manager' },
  jusbrasil: { company: 'Jusbrasil', role: 'Product Designer' },
}

/** The live site, where there's one to visit ("Live site" in the rail). */
const LIVE: Record<string, string> = {
  smartify: 'https://smartify.org',
}

/** Projects showing only their headline, facts and cover for now (the rest of the study comes later). */
const BRIEF = new Set(['reflections', 'chomp'])
/** Pictures only for now, each the column's full width, no Overview text (the full case study is on its way). */
const NO_TEXT = new Set(['frete-com'])

export type CasePhase = 'opening' | 'open' | 'closing'

export function CasePage({
  project,
  phase,
  from,
  cardRect,
  onOpened,
  onClosed,
  onBack,
  reduce,
}: {
  project: Project
  phase: CasePhase
  /** Where the card's cover sat when it was clicked; none (a direct link, the next project) just fades in. */
  from: Rect | null
  /** Where the card's cover sits now, to fly back into on close. */
  cardRect: () => Rect | null
  onOpened: () => void
  onClosed: () => void
  onBack: () => void
  reduce: boolean
}) {
  const study = CASE_STUDIES[project.slug]
  const full = BRIEF.has(project.slug) ? undefined : study // the study's body, unless the project is brief for now
  const facts = FACTS[project.slug] ?? {}
  const scroller = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null) // the cover's place on the page
  const fly = useRef<HTMLDivElement>(null) // the cover while it travels, above everything
  const veil = useRef<HTMLDivElement>(null) // white, over Work while the cover is in the middle
  const flyInner = useRef<HTMLDivElement>(null) // the travelling picture, for its zoom
  const snap = useRef<HTMLCanvasElement>(null) // a still of the film until the travelling copy catches up
  const animated = phase === 'opening' && !!from && !reduce
  const [flying, setFlying] = useState(animated)
  const [revealed, setRevealed] = useState(!animated) // the headline and facts rise in once the reveal starts
  useEffect(() => scroller.current?.focus({ preventScroll: true }), []) // so Esc and the keys scroll it

  useLayoutEffect(() => {
    const page = scroller.current
    const cover = fly.current
    const inner = flyInner.current
    const canvas = snap.current
    if (!slot.current || !page || !cover || !veil.current || !inner || !canvas) return
    let gone = false
    const cardCover = () => document.querySelector(`[data-work-cover="${project.slug}"]`)
    // The page holds still while the cover travels (a trackpad's leftover scroll would move its slot).
    const lock = () => (page.style.overflowY = 'hidden')
    const unlock = () => (page.style.overflowY = '')
    const run = async () => {
      if (phase === 'opening') {
        if (!from || reduce) {
          // A direct link or the next project: the page simply fades in.
          setRevealed(true)
          if (!reduce) await animate(page, { opacity: [0, 1] }, { duration: 0.5, ease: EASE })
          if (!gone) onOpened()
          return
        }
        // The cover lands in its own place on the page (centred across, under the headline) and
        // stays there while the page opens around it, so the headline is in view from the start.
        lock()
        page.scrollTop = 0
        let to = rectOf(slot.current!)
        // The travelling copy starts as the card looks right now: its zoom, and the film's frame
        // (a still until its own copy of the film reaches the same moment).
        const card = cardCover()
        const cardFilm = videoOf(card)
        const zoom = zoomOf(cardFilm ?? card?.querySelector('img') ?? null)
        still(canvas, cardFilm)
        follow(cardFilm, videoOf(inner)).then(() => (canvas.style.visibility = 'hidden'))
        follow(cardFilm, videoOf(slot.current)) // the slot's film keeps time with it, for the hand-over
        // 1. The cover leaves its card for its place; the rest of Work goes white.
        page.style.clipPath = band(to)
        Object.assign(cover.style, { visibility: 'visible' })
        await Promise.all([
          animate(cover, { ...box(from), borderRadius: 12 }, { duration: 0 }).then(() =>
            animate(cover, box(to), { duration: TO_MIDDLE, ease: FLY }),
          ),
          animate(inner, { scale: [zoom, 1] }, { duration: TO_MIDDLE, ease: FLY }),
          animate(veil.current!, { opacity: [0, 1] }, { duration: TO_MIDDLE * 0.8, ease: EASE }),
        ])
        if (gone) return
        // Should the slot have moved after all (a late font, a resize), catch up with it.
        const now = rectOf(slot.current!)
        if (Math.abs(now.top - to.top) + Math.abs(now.left - to.left) + Math.abs(now.width - to.width) > 1) {
          to = now
          await animate(cover, box(to), { duration: 0.2, ease: EASE })
          if (gone) return
        }
        // 2. The cover holds still; the page opens up and down from its band.
        setRevealed(true)
        await animate(page, { clipPath: [band(to), OPEN_CLIP] }, { duration: REVEAL, ease: FLY })
        if (gone) return
        // Hand over to the page's own copy at the same moment of the film, then drop the travelling one.
        await follow(videoOf(inner), videoOf(slot.current))
        if (gone) return
        page.style.clipPath = ''
        cover.style.visibility = 'hidden'
        unlock()
        setFlying(false)
        onOpened()
      } else if (phase === 'closing') {
        const card = cardRect()
        if (!card || reduce) {
          if (!reduce) await animate(page, { opacity: 0 }, { duration: 0.4, ease: EASE })
          if (!gone) onClosed()
          return
        }
        lock()
        const at = rectOf(slot.current!)
        // If the cover is on screen it stays where it is; scrolled away, it comes back to the middle.
        const vh = window.innerHeight
        const inView = at.top > -at.height * 0.25 && at.top + at.height < vh + at.height * 0.25
        const hold = inView ? at : middle(at)
        const slotFilm = videoOf(slot.current)
        still(canvas, slotFilm)
        follow(slotFilm, videoOf(inner)).then(() => (canvas.style.visibility = 'hidden'))
        inner.style.transform = ''
        setFlying(true)
        Object.assign(cover.style, { ...px(box(at)), visibility: 'visible', opacity: '1' })
        // 1. The page closes in on the cover's band.
        await Promise.all([
          animate(page, { clipPath: [OPEN_CLIP, band(hold)] }, { duration: REVEAL * 0.85, ease: FLY }),
          inView ? Promise.resolve() : animate(cover, box(hold), { duration: REVEAL * 0.85, ease: FLY }),
        ])
        if (gone) return
        page.style.visibility = 'hidden'
        // 2. Back into its card, Work coming back around it.
        // The card may be under the pointer, zoomed in a little: land at its zoom.
        const zoom = cardCover()?.closest('a')?.matches(':hover') ? 1.03 : 1
        await Promise.all([
          animate(cover, box(card), { duration: TO_MIDDLE, ease: FLY }),
          animate(inner, { scale: zoom }, { duration: TO_MIDDLE, ease: FLY }),
          animate(veil.current!, { opacity: 0 }, { duration: TO_MIDDLE * 0.8, delay: TO_MIDDLE * 0.15, ease: EASE }),
        ])
        if (gone) return
        // The card shows again under it (its film may be paused on its first frame): a short cross-fade.
        const back = cardCover() as HTMLElement | null
        if (back) {
          back.style.visibility = 'visible'
          await animate(cover, { opacity: 0 }, { duration: 0.25, ease: EASE })
        }
        if (!gone) onClosed()
      }
    }
    run()
    return () => {
      gone = true
    }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps -- runs once per phase

  const intro = NO_TEXT.has(project.slug) ? [] : (study?.intro ?? [])
  const sections: Section[] = full?.sections ?? []
  const live = LIVE[project.slug]
  const details = [
    { label: 'Company', value: facts.company ?? project.client },
    project.year && { label: 'Year', value: project.year },
    facts.role && { label: 'Role', value: facts.role },
    facts.team && { label: 'Team', value: facts.team },
    facts.platform && { label: 'Platform', value: facts.platform },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <>
      {/* The page's colour over Work while the cover travels. */}
      <div ref={veil} aria-hidden className="pointer-events-none fixed inset-0 z-[54]" style={{ background: BG, opacity: animated ? 0 : 1 }} />
      <div
        ref={scroller}
        role="dialog"
        aria-modal="true"
        aria-label={project.client}
        tabIndex={-1}
        className="fixed inset-0 z-[55] overflow-y-auto overscroll-contain outline-none"
        // Hidden but for the cover's band until the reveal (set before the first paint).
        style={{ background: BG, fontFamily: UI, color: INK, clipPath: animated ? 'inset(50% 0px 50% 0px)' : undefined, opacity: !from && !reduce && phase === 'opening' ? 0 : undefined }}
        onKeyDown={(e) => e.key === 'Escape' && onBack()}
      >
        <div className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,64px)] pt-9 pb-[clamp(80px,9vw,140px)]">
          {/* Back: a quiet link, a soft tint behind it on hover like the site's other buttons. */}
          <button
            type="button"
            onClick={onBack}
            className="group/back -ml-3 flex h-9 items-center gap-2 rounded-full px-3 text-[15px] font-medium transition-colors hover:bg-[#09090b]/[0.06]"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover/back:-translate-x-0.5" strokeWidth={1.75} aria-hidden />
            Back to work
          </button>

          {/* The headline, the project's line in Marcellus. */}
          <Rise k={0} shown={revealed} reduce={reduce} className="mt-[clamp(40px,8vh,72px)]">
            <h1 className="max-w-[11.5em] text-[clamp(38px,4.2vw,60px)] leading-[1.13] text-balance" style={{ fontFamily: SERIF }}>
              {project.line}
            </h1>
          </Rise>

          <div className="mt-10 flex flex-col gap-[clamp(40px,5vw,56px)] lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12">
            {/* The story column. */}
            <div className="flex min-w-0 flex-col gap-12">
              {/* The cover, inset in a tile. The flying cover lands in the slot. */}
              <div className="rounded-[18px] p-2" style={{ background: TILE }}>
                <div
                  ref={slot}
                  className="relative aspect-[786/484] w-full overflow-hidden rounded-[12px]"
                  style={{ background: TILE, visibility: flying ? 'hidden' : 'visible' }}
                >
                  {project.media.kind === 'video' ? (
                    <FullScreen label={`${project.client} walkthrough`}>
                      <Cover project={project} />
                    </FullScreen>
                  ) : (
                    <Cover project={project} />
                  )}
                </div>
              </div>

              {intro.length > 0 && (
                <Rise k={1} shown={revealed} reduce={reduce}>
                  <h2 className="text-[28px] font-medium tracking-[-0.01em]">Overview</h2>
                  <div className="mt-5 flex flex-col gap-5 text-[17px] leading-[28px]">
                    {intro.map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                  </div>
                </Rise>
              )}
              {[study?.hero ?? []].flat().map((f, i) => (
                <Reveal key={i} root={scroller} className="w-full">
                  <Media figure={f} />
                </Reveal>
              ))}
              {sections.map((s, i) => (
                <Reveal key={i} root={scroller} className="w-full">
                  <CaseSection section={s} />
                </Reveal>
              ))}
              {full?.images && full.images.length > 0 && (
                <Reveal root={scroller} className="grid w-full gap-6 md:grid-cols-2">
                  {full.images.map((f, i) =>
                    NO_TEXT.has(project.slug) ? (
                      // Each the column's full width, but for the two smaller ones (2 and 3), side by side.
                      <div key={i} className={i === 1 || i === 2 ? '' : 'md:col-span-2'}>
                        <Media figure={f} fill />
                      </div>
                    ) : (
                      <Media key={i} figure={f} />
                    ),
                  )}
                </Reveal>
              )}
              {full?.role && (
                <Reveal root={scroller} className="w-full">
                  <h2 className="text-[22px] font-medium tracking-[-0.01em]">My role</h2>
                  <p className="mt-4 text-[17px] leading-[28px]">{full.role}</p>
                </Reveal>
              )}
            </div>

            {/* The right rail: the project's details, its tags, the live site. */}
            <Rise k={2} shown={revealed} reduce={reduce} className="lg:sticky lg:top-8">
              <aside aria-label="Project details" className="flex flex-col gap-5 lg:pt-10">
                <dl className="flex flex-col gap-3.5 text-[14px]">
                  {details.map((d) => (
                    <div key={d.label} className="flex justify-between gap-6">
                      <dt>{d.label}</dt>
                      <dd className="text-right" style={{ color: VALUE }}>
                        {d.value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <hr className="border-0 border-t" style={{ borderColor: TILE }} />
                {project.tags.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {project.tags.map((t) => (
                      <li key={t} className="rounded-full bg-[#dcdcdc] px-2.5 py-[5px] text-[13px] leading-4" style={{ color: VALUE }}>
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
                {live && (
                  <a
                    href={live}
                    target="_blank"
                    rel="noreferrer"
                    className="group/live flex h-10 items-center justify-center gap-2 rounded-[10px] border text-[15px] font-medium transition-colors hover:bg-[#09090b]/[0.04]"
                    style={{ borderColor: TILE }}
                  >
                    Live site
                    <ArrowUpRight
                      className="size-4 transition-transform duration-300 group-hover/live:translate-x-0.5 group-hover/live:-translate-y-0.5"
                      style={{ color: SALMON }}
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  </a>
                )}
                {(BRIEF.has(project.slug) || NO_TEXT.has(project.slug)) && (
                  <p className="flex items-center justify-center gap-2 text-[13px]" style={{ color: SUBTLE }}>
                    <span aria-hidden className="size-[7px] rounded-full" style={{ background: SALMON }} />
                    Full case study coming soon
                  </p>
                )}
              </aside>
            </Rise>
          </div>
        </div>
      </div>

      {/* The travelling cover (moved by the open and close above); hidden once it has landed. */}
      <div
        ref={fly}
        aria-hidden
        className="pointer-events-none fixed z-[56] overflow-hidden rounded-[12px]"
        style={{ background: BG, visibility: animated ? 'visible' : 'hidden', ...(from ? px(box(from)) : {}) }}
      >
        {/* No poster over the film here: the still below stands in until it plays at the right moment. */}
        <div ref={flyInner} className="size-full [&_video+img]:hidden">
          <Cover project={project} />
        </div>
        <canvas ref={snap} aria-hidden className="absolute inset-0 size-full object-cover" style={{ visibility: 'hidden' }} />
      </div>
    </>
  )
}

/** The project's cover: its video (playing) or picture, or a light "Coming soon" panel. */
function Cover({ project }: { project: Project }) {
  if (project.media.kind === 'soon')
    return (
      <div className="grid size-full place-items-center">
        <span className="text-[clamp(20px,2vw,28px)]" style={{ fontFamily: SERIF, color: SUBTLE }}>
          Coming soon
        </span>
      </div>
    )
  return <CardMedia media={project.media} label={project.client} active />
}

function CaseSection({ section }: { section: Section }) {
  const images = section.media?.images ?? []
  return (
    <div className="flex flex-col gap-[clamp(28px,3vw,40px)]">
      <div>
        {section.heading && <h2 className="text-[22px] font-medium tracking-[-0.01em]">{section.heading}</h2>}
        <div className="mt-4 flex flex-col gap-5 text-[17px] leading-[28px]">
          {section.body?.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {section.type === 'quote' && section.quote && (
            <blockquote className="border-l-2 pl-5 text-[clamp(22px,2vw,28px)] leading-[1.35]" style={{ fontFamily: SERIF, borderColor: INK }}>
              {section.quote}
            </blockquote>
          )}
          {section.type === 'phases' && section.phases && (
            <div className="grid gap-6 sm:grid-cols-2">
              {section.phases.map((ph) => (
                <div key={ph.title}>
                  <p className="text-[14px] font-semibold" style={{ color: INK }}>
                    {ph.title}
                  </p>
                  <ul className="mt-2 flex flex-col gap-1 text-[16px]">
                    {ph.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {section.type === 'stats' && section.stats && (
            <div>
              <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                {section.stats.map((st) => (
                  <div key={st.label}>
                    <dt className="text-[clamp(32px,3vw,44px)] leading-none" style={{ fontFamily: SERIF, color: INK }}>
                      {st.value}
                    </dt>
                    <dd className="mt-2 text-[14px]" style={{ color: SUBTLE }}>
                      {st.label}
                    </dd>
                  </div>
                ))}
              </dl>
              {section.statsNote && (
                <p className="mt-4 text-[13px]" style={{ color: SUBTLE }}>
                  {section.statsNote}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {images.length > 0 && (
        <div className={`grid w-full gap-6 ${images.length > 1 && section.media?.layout !== 'stack' ? 'md:grid-cols-2' : ''}`}>
          {images.map((f, i) => (
            <Media key={i} figure={f} />
          ))}
        </div>
      )}
    </div>
  )
}

/** A picture or film of the project, inset in a grey tile like the cover, with its caption under it. */
/** `fill`: the picture takes the column's full width, whatever its own size. */
function Media({ figure: given, fill }: { figure: Figure; fill?: boolean }) {
  const figure = fill ? { ...given, natural: false } : given
  return (
    <figure className="w-full">
      <div style={{ background: TILE }} className={`rounded-[18px] p-2 ${figure.natural ? 'mx-auto w-fit max-w-full' : ''}`}>
        <div className="overflow-hidden rounded-[12px]">
          {figure.video ? (
            <FullScreen label={figure.alt ?? 'film'}>
              <video autoPlay muted loop playsInline poster={figure.video.poster} aria-label={figure.alt} className="block w-full">
                {figure.video.webm && <source src={figure.video.webm} type="video/webm" />}
                {figure.video.mp4 && <source src={figure.video.mp4} type="video/mp4" />}
              </video>
            </FullScreen>
          ) : (
            figure.src && <img src={figure.src} alt={figure.alt ?? ''} loading="lazy" className={figure.natural ? 'block max-h-[80vh] w-auto' : 'block w-full'} />
          )}
        </div>
      </div>
      {figure.caption && (
        <figcaption className="mt-3 text-[14px]" style={{ color: SUBTLE }}>
          {figure.caption}
        </figcaption>
      )}
    </figure>
  )
}

/** A block of the title screen, rising in once the cover has landed. */
function Rise({ k, shown, reduce, className, children }: { k: number; shown: boolean; reduce: boolean; className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={`w-full ${className ?? ''}`}
      initial={{ opacity: 0, y: reduce ? 0 : 18 }}
      animate={shown ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : k * 0.08, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/** A block of the case study, fading up as it scrolls into view. */
function Reveal({ root, className, children }: { root: RefObject<HTMLDivElement | null>; className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ root, once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}
