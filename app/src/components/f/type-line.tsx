import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

const TYPE_MS = 85 // per letter, plus a little jitter so it feels typed by hand
const DELETE_MS = 38
const HOLD_MS = 2600 // a finished phrase stays this long
const GAP_MS = 380 // empty line before the next phrase starts

/**
 * One giant line that types a phrase, holds it, deletes it and types the next, in a loop, with a
 * caret at the end. The size is fixed for all phrases (the longest one fits the width), so the
 * line never jumps as the words change. Starts when `go` turns true.
 * With reduced motion it simply shows the first phrase.
 */
export function TypeLine({ phrases, go, className }: { phrases: string[]; go: boolean; className?: string }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(0)
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [k, setK] = useState(0) // which phrase is on screen
  // Everything after the first word is drawn as an outline ("BRUNO PARADAS" → PARADAS outlined).
  const outlineFrom = phrases[k] ? phrases[k].indexOf(' ') + 1 : 0

  // Size: the longest phrase (plus the caret) fills the width.
  useLayoutEffect(() => {
    const el = box.current
    const p = probe.current
    if (!el || !p) return
    const fit = () => {
      let widest = 0
      for (const ph of phrases) {
        p.textContent = ph
        widest = Math.max(widest, p.getBoundingClientRect().width)
      }
      if (widest) setSize(Math.floor(((200 * el.clientWidth) / (widest * 1.04)) * 100) / 100)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const family = getComputedStyle(p).fontFamily
    const weight = getComputedStyle(p).fontWeight
    document.fonts.load(`${weight} 100px ${family}`, phrases.join(' ')).then(fit).catch(() => {})
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      ro.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [phrases])

  // The typing loop.
  useEffect(() => {
    if (!go) return
    if (reduce) {
      setText(phrases[0])
      return
    }
    let t = 0
    let k = 0 // which phrase
    let n = 0 // letters shown
    let dir: 1 | -1 = 1
    const step = () => {
      const word = phrases[k]
      if (dir === 1) {
        n++
        setText(word.slice(0, n))
        setTyping(true)
        if (n >= word.length) {
          dir = -1
          setTyping(false)
          t = window.setTimeout(step, HOLD_MS)
        } else t = window.setTimeout(step, TYPE_MS + Math.random() * 55)
      } else {
        n--
        setText(word.slice(0, n))
        setTyping(true)
        if (n <= 0) {
          dir = 1
          k = (k + 1) % phrases.length
          setK(k)
          setTyping(false)
          t = window.setTimeout(step, GAP_MS)
        } else t = window.setTimeout(step, DELETE_MS)
      }
    }
    t = window.setTimeout(step, 350)
    return () => window.clearTimeout(t)
  }, [go, reduce, phrases])

  return (
    <span ref={box} className={cn('relative block', className)}>
      {/* Invisible ruler used to size the line, in a zero-size box so it never widens the page. */}
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 size-0 overflow-hidden">
        <span ref={probe} className="invisible block w-max whitespace-nowrap text-[200px]" />
      </span>
      <span aria-hidden className="block whitespace-nowrap leading-[0.9]" style={{ fontSize: size || undefined, minHeight: '0.9em' }}>
        {outlineFrom > 0 && text.length > outlineFrom ? (
          <>
            {text.slice(0, outlineFrom)}
            <span className="text-outline">{text.slice(outlineFrom)}</span>
          </>
        ) : (
          text
        )}
        <span
          className={cn(
            'ml-[0.04em] inline-block h-[0.82em] w-[0.035em] translate-y-[0.1em] rounded-full bg-accent-2 align-baseline',
            !typing && !reduce && 'animate-[caret_1.05s_steps(1)_infinite]',
          )}
        />
      </span>
    </span>
  )
}
