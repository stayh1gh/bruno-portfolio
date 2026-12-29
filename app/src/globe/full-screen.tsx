import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Maximize2, X } from 'lucide-react'

const EASE = [0.2, 0.7, 0.2, 1] as const

type Film = { sources: { src: string; type: string }[]; poster: string; at: number; ratio: number }

/**
 * Makes the film inside open large, in a modal over the page: a click anywhere on it, or its corner
 * button. The modal's copy carries on from the same moment, with the player's controls; the one on
 * the page waits meanwhile, and goes back to its silent loop after.
 */
export function FullScreen({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const wasPlaying = useRef(false)
  const [film, setFilm] = useState<Film | null>(null)
  const inline = () => root.current?.querySelector('video') ?? null

  const open = () => {
    const video = inline()
    if (!video) return
    wasPlaying.current = !video.paused
    video.pause()
    setFilm({
      sources: [...video.querySelectorAll('source')].map((s) => ({ src: s.src, type: s.type })),
      poster: video.poster,
      at: video.currentTime,
      ratio: video.videoWidth ? video.videoWidth / video.videoHeight : 786 / 484,
    })
  }
  const close = () => {
    setFilm(null)
    if (wasPlaying.current) inline()?.play().catch(() => {})
  }

  return (
    <div ref={root} className="group/film relative size-full">
      {children}
      <button
        ref={opener}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`Open larger: ${label}`}
        className="absolute inset-0 cursor-zoom-in rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[#09090b] focus-visible:ring-inset"
      >
        {/* Always there on touch; with a mouse it shows over the film (or on keyboard focus). */}
        <span
          aria-hidden
          className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full bg-[#09090b]/70 text-white transition-opacity duration-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-has-focus-visible/film:opacity-100 [@media(hover:hover)]:group-hover/film:opacity-100"
        >
          <Maximize2 className="size-4" strokeWidth={1.75} />
        </span>
      </button>
      {createPortal(<AnimatePresence onExitComplete={() => opener.current?.focus({ preventScroll: true })}>{film && <FilmModal key="film" film={film} label={label} onClose={close} />}</AnimatePresence>, document.body)}
    </div>
  )
}

/** A native modal dialog: it sits above everything and holds the focus. */
function FilmModal({ film, label, onClose }: { film: Film; label: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const d = dialog.current
    d?.showModal()
    return () => d?.close()
  }, [])

  return (
    <motion.dialog
      ref={dialog}
      aria-label={label}
      data-lenis-prevent
      className="fixed inset-0 m-0 grid size-full max-h-none max-w-none cursor-zoom-out place-items-center overflow-hidden bg-[#09090b]/85 p-0 backdrop:bg-transparent"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}
      // Escape closes the film only: the project page under it listens for it too.
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={onClose}
    >
      <motion.div
        className="cursor-default overflow-hidden rounded-[12px] bg-black"
        // As large as the screen allows, with room around it for the close button.
        style={{ '--r': film.ratio, width: 'min(100vw - 32px, (100dvh - 128px) * var(--r))', aspectRatio: film.ratio } as CSSProperties}
        initial={{ scale: reduce ? 1 : 0.96 }}
        animate={{ scale: 1 }}
        exit={{ scale: reduce ? 1 : 0.98 }}
        transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
      >
        <video
          autoPlay
          muted
          loop
          playsInline
          controls
          controlsList="nofullscreen"
          disablePictureInPicture
          poster={film.poster}
          aria-label={label}
          className="block size-full"
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = film.at
          }}
        >
          {film.sources.map((s) => (
            <source key={s.src} src={s.src} type={s.type} />
          ))}
        </video>
      </motion.div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-3 right-4 grid size-10 cursor-pointer place-items-center rounded-full bg-white/10 text-white transition-colors outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
      >
        <X className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
    </motion.dialog>
  )
}
