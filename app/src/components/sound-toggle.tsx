import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { onSoundChange, onVolumeChange, setSoundEnabled, setSoundVolume, soundEnabled, soundVolume } from '@/lib/sound-pref'
import { setupMusic, unlockMusic } from '@/lib/music'
import { playHoverTick, setupHoverSound } from '@/lib/hover-sound'
import { cn } from '@/lib/utils'

/**
 * Sound control: the music on/off button, in the bottom-left corner by default or `inline` inside a
 * bar. In the corner, pointing at it (or tabbing into it) slides out a volume slider with the
 * level as a number; the hover tick plays as you drag so you hear the level. Browsers only play
 * audio after a click or key press, so the first interaction anywhere on the page unlocks it.
 */
export function SoundToggle({ inline = false }: { inline?: boolean }) {
  const [on, setOn] = useState(soundEnabled)
  const [volume, setVolume] = useState(soundVolume)
  useEffect(() => onSoundChange(setOn), [])
  useEffect(() => onVolumeChange(setVolume), [])
  useEffect(setupMusic, [])
  useEffect(setupHoverSound, [])
  // The hero (where the game is taken over) has no sound control: it shows from the next section on.
  useEffect(() => {
    if (inline) return
    const hero = document.getElementById('top')
    if (!hero) return
    const html = document.documentElement
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio > 0.5) html.dataset.onHero = ''
      else delete html.dataset.onHero
    }, { threshold: [0, 0.5, 1] })
    io.observe(hero)
    return () => {
      io.disconnect()
      delete html.dataset.onHero
    }
  }, [inline])
  useEffect(() => {
    const unlock = () => unlockMusic()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const audible = on && volume > 0
  const Icon = !audible ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  const toggle = () => {
    // Turning it on at zero volume would stay silent, so bring the level back up too.
    if (!audible && volume === 0) setSoundVolume(0.15)
    setSoundEnabled(!audible)
  }
  const icon = (
    <motion.span key={audible ? 'on' : 'off'} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </motion.span>
  )

  if (inline)
    return (
      <button
        onClick={toggle}
        aria-pressed={audible}
        aria-label={audible ? 'Turn sound off' : 'Turn sound on'}
        title={audible ? 'Sound on' : 'Sound off'}
        className="grid size-9 place-items-center rounded-full text-muted outline-none transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-accent-2/60"
      >
        {icon}
      </button>
    )

  const pct = Math.round((audible ? volume : 0) * 100)
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1, duration: 0.6 }}
      className="game-fade hero-hide group/sound fixed bottom-5 left-5 z-50 flex h-10 items-center rounded-full border border-line bg-bg/70 text-muted backdrop-blur-md transition-colors duration-300 hover:border-fg/25 focus-within:border-fg/25 md:bottom-6 md:left-8 xl:left-12"
    >
      <button
        onClick={toggle}
        aria-pressed={audible}
        aria-label={audible ? 'Turn sound off' : 'Turn sound on'}
        className="grid size-10 shrink-0 place-items-center rounded-full outline-none transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-accent-2/60"
      >
        {icon}
      </button>
      {/* The volume: hidden until the control is pointed at or focused. */}
      <div className="grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/sound:grid-cols-[1fr] group-hover/sound:opacity-100 group-focus-within/sound:grid-cols-[1fr] group-focus-within/sound:opacity-100">
        <div className="flex items-center gap-3 overflow-hidden">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={pct}
            aria-label="Volume"
            aria-valuetext={`${pct}%`}
            onChange={(e) => {
              const v = Number(e.target.value) / 100
              setSoundVolume(v)
              if (v > 0 && !on) setSoundEnabled(true)
              if (v === 0 && on) setSoundEnabled(false)
              playHoverTick() // hear the new level
            }}
            style={{ '--v': `${pct}%` } as React.CSSProperties}
            className="volume-range ml-0.5 w-24"
          />
          <span className={cn('w-[3ch] pr-4 text-right font-mono text-[11px] tabular-nums', audible ? 'text-fg' : 'text-subtle')}>{pct}</span>
        </div>
      </div>
    </motion.div>
  )
}
