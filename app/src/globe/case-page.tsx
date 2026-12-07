import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { animate, motion } from 'motion/react'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { FEATURED, type Project } from '@/data'
import { CASE_STUDIES, type Figure, type Section } from '@/case-studies'
import { CardMedia } from '@/components/work'

/**
 * A project's case study, as Bruno designed it in Figma ("Case · Reflections — Desktop 1441", node
 * 244:5591): a white page with a "Back to work" pill, the headline in Marcellus with a line under
 * it, a row of facts (client, company, role, keywords) over a hairline, the project's cover, and a
 * "Read the case study" link down to the sections (a label and heading at the left, the text at the
 * right), then my role with the skills as chips, and a "Next project" pill.
 *
 * It opens from a Work card in two moves: the card's cover flies to its place on this page (centred
 * across, under the headline, at its size here) over a white veil that hides the rest of Work, and
 * stays there; then the page opens from the cover's band upward and downward (a clip), revealing
 * the headline above it. Closing plays it backwards, into the card (`phase`).
 */

const SERIF = "'Marcellus', Georgia, serif"
const BODY = "'Geist Variable', 'Geist', ui-sans-serif, system-ui, sans-serif"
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
const INK = '#07090d'
const SUBTLE = '#66738a'
const SALMON = '#fa8072'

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
const FACTS: Record<string, { company?: string; role?: string }> = {
  reflections: { company: 'Katapult Labs', role: 'Design Engineer' },
  smartify: { company: 'Smartify', role: 'Product Designer' },
  'frete-com': { company: 'frete.com', role: 'Design System Manager' },
  jusbrasil: { company: 'Jusbrasil', role: 'Product Designer' },
}

/** Projects showing only their headline, facts and cover for now (the rest of the study comes later). */
const BRIEF = new Set(['reflections', 'chomp'])

export type CasePhase = 'opening' | 'open' | 'closing'

export function CasePage({
  project,
  phase,
  from,
  cardRect,
  onOpened,
  onClosed,
  onBack,
  onNext,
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
  onNext: (slug: string) => void
  reduce: boolean
}) {
  const study = CASE_STUDIES[project.slug]
  const full = BRIEF.has(project.slug) ? undefined : study // the study's body, unless the project is brief for now
  const facts = FACTS[project.slug] ?? {}
  const next = FEATURED[(FEATURED.findIndex((p) => p.slug === project.slug) + 1) % FEATURED.length]
  const scroller = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null) // the cover's place on the page
  const studyRef = useRef<HTMLDivElement>(null)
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

  const intro = study?.intro ?? []
  // The first section carries the "Context" label, as in the design; the study's film follows it.
  const sections: (Section & { label?: string })[] = (full?.sections ?? []).map((s, i) => (i === 0 ? { ...s, label: 'Context' } : s))
  const facts4 = [
    { label: 'Client', value: project.client },
    facts.company && { label: 'Company', value: facts.company },
    facts.role && { label: 'Role', value: facts.role },
    project.tags.length > 0 && { label: 'Keywords', value: project.tags.join(', ') },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <>
      {/* White over Work while the cover travels. */}
      <div ref={veil} aria-hidden className="pointer-events-none fixed inset-0 z-[54] bg-white" style={{ opacity: animated ? 0 : 1 }} />
      <div
        ref={scroller}
        role="dialog"
        aria-modal="true"
        aria-label={project.client}
        tabIndex={-1}
        className="fixed inset-0 z-[55] overflow-y-auto overscroll-contain bg-white outline-none"
        // Hidden but for the cover's band until the reveal (set before the first paint).
        style={{ fontFamily: BODY, color: INK, clipPath: animated ? 'inset(50% 0px 50% 0px)' : undefined, opacity: !from && !reduce && phase === 'opening' ? 0 : undefined }}
        onKeyDown={(e) => e.key === 'Escape' && onBack()}
      >
        {/* The title screen: one centred column, 980px at most. */}
        <div className="mx-auto flex w-full max-w-[1060px] flex-col items-center gap-10 px-[clamp(20px,4vw,40px)] pt-[clamp(32px,5vh,72px)]">
          <div className="w-full">
            {/* A quiet text link back, small and grey; on hover its letters flip over to salmon. */}
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to work"
              className="group/back -ml-1 flex items-center gap-1.5 rounded-md px-1 py-1 text-[14px] leading-none"
              style={{ fontFamily: UI, color: SUBTLE }}
            >
              <ArrowLeft
                className="size-3.5 transition-[transform,color] duration-300 group-hover/back:-translate-x-0.5 group-hover/back:text-[var(--salmon)]"
                style={{ '--salmon': SALMON } as React.CSSProperties}
                strokeWidth={1.75}
                aria-hidden
              />
              <FlipText text="Back to work" to={SALMON} />
            </button>
          </div>
          <Rise k={0} shown={revealed} reduce={reduce}>
            <h1 className="max-w-[782px] text-[clamp(36px,3.6vw,52px)] leading-[1.06] tracking-[-0.03em]" style={{ fontFamily: SERIF }}>
              {project.line}
            </h1>
            {intro[0] && <p className="mt-4 max-w-[782px] text-[clamp(17px,1.32vw,19px)] leading-[1.5] text-[#2a3344]">{intro[0]}</p>}
          </Rise>
          <Rise k={1} shown={revealed} reduce={reduce}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#d1d1d1] pt-4 md:flex md:justify-between">
              {facts4.map((f) => (
                <div key={f.label} className="flex flex-col gap-2 leading-[1.5]">
                  <dt className="text-[12px]" style={{ color: SUBTLE }}>
                    {f.label}
                  </dt>
                  <dd className="text-[14px] text-black">{f.value}</dd>
                </div>
              ))}
            </dl>
          </Rise>
          {/* The cover's slot: the flying cover lands here, then this one takes over. */}
          <div
            ref={slot}
            className="relative aspect-[980/611] w-full overflow-hidden rounded-[12.6px] bg-[#f3f4f7]"
            style={{ visibility: flying ? 'hidden' : 'visible' }}
          >
            <Cover project={project} />
          </div>
          {BRIEF.has(project.slug) && (
            <Rise k={2} shown={revealed} reduce={reduce} className="-mt-4 flex justify-center">
              <p className="text-[12px] leading-none tracking-[0.14em] uppercase" style={{ fontFamily: UI, color: SUBTLE }}>
                (Full case study coming soon)
              </p>
            </Rise>
          )}
          {full && (
            <Rise k={2} shown={revealed} reduce={reduce} className="flex justify-center">
              <button
                type="button"
                onClick={() => studyRef.current && scroller.current?.scrollTo({ top: studyRef.current.offsetTop - 24, behavior: reduce ? 'auto' : 'smooth' })}
                className="flex items-center gap-2 text-[16px] leading-[1.5] transition-colors hover:text-[#2a3344]"
                style={{ color: SUBTLE }}
              >
                <ArrowDown className="size-4" strokeWidth={1.5} aria-hidden />
                Read the case study
              </button>
            </Rise>
          )}
        </div>

        {/* The case study, in the title's column (980px at most), so everything lines up. */}
        <div ref={studyRef} className="mx-auto flex w-full max-w-[1060px] flex-col items-center gap-[clamp(72px,9vw,128px)] px-[clamp(20px,4vw,40px)] pt-[clamp(56px,6vw,80px)] pb-[clamp(80px,9vw,128px)]">
          {sections.map((s, i) => (
            <Fragment key={i}>
              <Reveal root={scroller} className="w-full">
                <CaseSection section={s} />
              </Reveal>
              {i === 0 && full?.hero && (
                <Reveal root={scroller} className="w-full">
                  <Media figure={full.hero} />
                </Reveal>
              )}
            </Fragment>
          ))}
          {sections.length === 0 && full?.hero && (
            <Reveal root={scroller} className="w-full">
              <Media figure={full.hero} />
            </Reveal>
          )}
          {full?.images && full.images.length > 0 && (
            <Reveal root={scroller} className="grid w-full gap-6 md:grid-cols-2">
              {full.images.map((f, i) => (
                <Media key={i} figure={f} />
              ))}
            </Reveal>
          )}
          {full?.role && (
            <Reveal root={scroller} className="w-full">
              <Row label={<h2 className="text-[clamp(28px,2.5vw,36px)] leading-none tracking-[-0.03em]" style={{ fontFamily: SERIF }}>My role</h2>}>
                <p>{full.role}</p>
                {full.skills && (
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {full.skills.map((s) => (
                      <li
                        key={s}
                        className="rounded-full border-[1.5px] border-[#1d2533] px-3 py-1 text-[13px] leading-[1.4] font-medium"
                        style={{ fontFamily: UI }}
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                )}
              </Row>
            </Reveal>
          )}
          {next && next.slug !== project.slug && <Pill onClick={() => onNext(next.slug)}>Next project</Pill>}
        </div>
      </div>

      {/* The travelling cover (moved by the open and close above); hidden once it has landed. */}
      <div
        ref={fly}
        aria-hidden
        className="pointer-events-none fixed z-[56] overflow-hidden rounded-[12px] bg-[#f3f4f7]"
        style={{ visibility: animated ? 'visible' : 'hidden', ...(from ? px(box(from)) : {}) }}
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
        <span className="text-[clamp(20px,2vw,28px)] text-[#5b6070]" style={{ fontFamily: SERIF }}>
          Coming soon
        </span>
      </div>
    )
  return <CardMedia media={project.media} label={project.client} active />
}

/**
 * Text whose letters flip over, one after another, to a copy in `to` while its group (`group/back`)
 * is hovered: each letter turns away upward as the coloured one turns in from below.
 */
function FlipText({ text, to }: { text: string; to: string }) {
  const turn = 'transition-transform duration-[450ms] ease-[cubic-bezier(.2,.7,.2,1)] [backface-visibility:hidden]'
  return (
    <span aria-hidden className="inline-flex [perspective:300px]">
      {[...text].map((ch, i) => (
        <span key={i} className="relative inline-block" style={{ transitionDelay: `${i * 18}ms` }}>
          <span className={`block origin-[50%_0%] group-hover/back:[transform:translateY(-100%)_rotateX(90deg)] ${turn}`} style={{ transitionDelay: `${i * 18}ms` }}>
            {ch === ' ' ? '\u00a0' : ch}
          </span>
          <span
            className={`absolute inset-0 block origin-[50%_100%] [transform:translateY(100%)_rotateX(-90deg)] group-hover/back:[transform:translateY(0)_rotateX(0deg)] ${turn}`}
            style={{ color: to, transitionDelay: `${i * 18}ms` }}
          >
            {ch === ' ' ? '\u00a0' : ch}
          </span>
        </span>
      ))}
    </span>
  )
}

/** The outlined pill button of the design ("Back to work", "Next project"). */
function Pill({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-[#9aa7bd] px-4 py-2 text-[16px] leading-[1.5] font-medium transition-colors hover:border-[#07090d] hover:bg-[#07090d]/[0.04]"
      style={{ fontFamily: UI, color: INK }}
    >
      {children}
    </button>
  )
}

/**
 * The design's Case/Section: a label column (272px) and the text beside it. Both sit in the title's
 * column, so a section's heading lines up with the headline and the cover above it.
 */
function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-6 md:flex-row md:gap-[clamp(32px,5vw,64px)]">
      <div className="shrink-0 md:w-[28%]">{label}</div>
      <div className="min-w-0 flex-1 text-[clamp(16px,1.25vw,18px)] leading-[1.65]">{children}</div>
    </div>
  )
}

function CaseSection({ section }: { section: Section & { label?: string } }) {
  const images = section.media?.images ?? []
  return (
    <div className="flex flex-col gap-[clamp(32px,4vw,56px)]">
      <Row
        label={
          <div className="flex flex-col gap-2 leading-[1.2]">
            {section.label && (
              <p className="text-[14px] font-semibold tracking-[-0.03em]" style={{ fontFamily: UI }}>
                {section.label}
              </p>
            )}
            {section.heading && (
              <h2 className="text-[clamp(28px,2.5vw,36px)] tracking-[-0.03em]" style={{ fontFamily: SERIF }}>
                {section.heading}
              </h2>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {section.body?.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {section.type === 'quote' && section.quote && (
            <blockquote className="border-l-2 border-[#07090d] pl-5 text-[clamp(22px,2vw,28px)] leading-[1.35]" style={{ fontFamily: SERIF }}>
              {section.quote}
            </blockquote>
          )}
          {section.type === 'phases' && section.phases && (
            <div className="grid gap-6 sm:grid-cols-2">
              {section.phases.map((ph) => (
                <div key={ph.title}>
                  <p className="text-[14px] font-semibold tracking-[-0.02em]" style={{ fontFamily: UI }}>
                    {ph.title}
                  </p>
                  <ul className="mt-2 flex flex-col gap-1 text-[16px]" style={{ color: '#2a3344' }}>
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
                    <dt className="text-[clamp(32px,3vw,44px)] leading-none" style={{ fontFamily: SERIF }}>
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
      </Row>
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

/** A picture or film of the project, rounded like the cover, with its caption under it. */
function Media({ figure }: { figure: Figure }) {
  return (
    <figure className="w-full">
      <div className={`overflow-hidden rounded-[12.6px] border border-[#0c0f20]/[0.06] bg-[#f3f4f7] ${figure.natural ? 'mx-auto w-fit max-w-full' : ''}`}>
        {figure.video ? (
          <video autoPlay muted loop playsInline poster={figure.video.poster} aria-label={figure.alt} className="block w-full">
            {figure.video.webm && <source src={figure.video.webm} type="video/webm" />}
            {figure.video.mp4 && <source src={figure.video.mp4} type="video/mp4" />}
          </video>
        ) : (
          figure.src && <img src={figure.src} alt={figure.alt ?? ''} loading="lazy" className={figure.natural ? 'block max-h-[80vh] w-auto' : 'block w-full'} />
        )}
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
