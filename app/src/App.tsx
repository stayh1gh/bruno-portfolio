import { useEffect, useState } from 'react'
import { MotionConfig, useReducedMotion } from 'motion/react'
import { Cursor } from './components/cursor'
import { SoundToggle } from './components/sound-toggle'
import { startSmoothScroll } from './lib/smooth-scroll'
import { openFromUrl } from './lib/deep-link'
import { DotField } from './components/f/dot-field'
import { Loader } from './components/f/loader'
import { NavF } from './components/f/nav'
import { Hero } from './components/f/hero'
import { AboutF } from './components/f/about'
import { Projects } from './components/f/projects'
import { OrbitLinks } from './components/f/orbit-links'
import { Contact } from './components/f/contact'
import { ProjectView } from './components/f/project-view'
import { AboutOverlay } from './components/f/about-overlay'
import { DesignsOverlay } from './components/f/designs-overlay'

/**
 * Option F: four sections and nothing else. Hero (name, edge to edge) → Featured work → About (what
 * I do, how I work, where I have worked) → Links (a still planet system) → Contact. Dark, cold, a quiet field of dot stars
 * behind everything. This is the type-led flavour Bruno chose ("F2 Type"); the other one, "F1
 * Orbit" (a dot galaxy in the hero, projects circling on a ring), is kept on the
 * `claude/portfolio-option-f` branch.
 *
 * The page starts behind a short dot loader; `go` flips when it finishes and everything that
 * makes an entrance (stars, nav, headline) keys off it.
 */
export default function App() {
  const reduce = useReducedMotion()
  const [go, setGo] = useState(false)
  useEffect(startSmoothScroll, [])
  // `?project=…`, `?about` and `?designs` open straight away once the loader is done.
  useEffect(() => {
    if (go) openFromUrl()
  }, [go])

  return (
    <MotionConfig reducedMotion="user">
      {reduce ? <Skip onDone={() => setGo(true)} /> : <Loader onDone={() => setGo(true)} />}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#06080c]" />
      <DotField go={go} />
      {/* Everything but the stars fades back while a project is open (index.css, .page-fade). */}
      <div className="page-fade">
        <NavF go={go} />
        <main>
          <Hero go={go} />
          <Projects />
          <AboutF />
          <OrbitLinks />
        </main>
        <Contact />
        <SoundToggle />
      </div>
      <ProjectView />
      <AboutOverlay />
      <DesignsOverlay />
      <Cursor />
    </MotionConfig>
  )
}

/** Reduced motion: no loader, the page is simply there. */
function Skip({ onDone }: { onDone: () => void }) {
  useEffect(onDone, [onDone])
  return null
}
