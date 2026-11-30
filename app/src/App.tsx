import { useEffect, useState } from 'react'
import { MotionConfig, useReducedMotion } from 'motion/react'
import { Cursor } from './components/cursor'
import { startSmoothScroll } from './lib/smooth-scroll'
import { DotField } from './components/f/dot-field'
import { Loader } from './components/f/loader'
import { NavF } from './components/f/nav'
import { Hero } from './components/f/hero'
import { AboutF } from './components/f/about'
import { Projects } from './components/f/projects'
import { Contact } from './components/f/contact'
import { OPTION } from './components/f/option'

/**
 * Option F: four sections and nothing else. Hero (name, edge to edge) → About (what I do, how I
 * work, where I have worked) → Featured work → Contact. Dark, cold, a quiet field of dot stars
 * behind everything. Two flavours, see components/f/option.ts (`/` and `/?v=2`).
 *
 * The page starts behind a short dot loader; `go` flips when it finishes and everything that
 * makes an entrance (stars, nav, headline) keys off it.
 */
export default function App() {
  const reduce = useReducedMotion()
  const [go, setGo] = useState(false)
  useEffect(startSmoothScroll, [])

  return (
    <MotionConfig reducedMotion="user">
      {reduce ? <Skip onDone={() => setGo(true)} /> : <Loader onDone={() => setGo(true)} />}
      <NavF go={go} />
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#06080c]" />
      <DotField galaxy={OPTION === 1} go={go} />
      <main>
        <Hero go={go} />
        <AboutF />
        <Projects />
      </main>
      <Contact />
      <OptionSwitch go={go} />
      <Cursor />
    </MotionConfig>
  )
}

/** Reduced motion: no loader, the page is simply there. */
function Skip({ onDone }: { onDone: () => void }) {
  useEffect(onDone, [onDone])
  return null
}

/** For comparing the two flavours while Option F is under review. Remove once one is chosen. */
function OptionSwitch({ go }: { go: boolean }) {
  if (!go) return null
  const item = (v: 1 | 2, label: string) => (
    <a
      href={v === 1 ? '/' : '/?v=2'}
      aria-current={OPTION === v ? 'page' : undefined}
      className={`rounded-full px-3 py-1.5 transition-colors duration-300 ${OPTION === v ? 'bg-fg text-bg' : 'text-muted hover:text-fg'}`}
    >
      {label}
    </a>
  )
  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-line bg-[#06080c]/80 p-1 text-[12px] font-medium backdrop-blur-md md:bottom-auto md:top-[22px]">
      {item(1, 'F1 Orbit')}
      {item(2, 'F2 Type')}
    </div>
  )
}
