/* PROTOTYPE ONLY — Floating Variant Switcher (#59) */
import { useEffect } from 'react'
import { PROTOTYPE_VARIANTS } from './badgeAttribution'

export default function PrototypeSwitcher({ current, onChange, useDemoData, onToggleDemoData }) {
  const index = Math.max(
    0,
    PROTOTYPE_VARIANTS.findIndex((v) => v.key === current)
  )

  const cycle = (delta) => {
    const nextIndex = (index + delta + PROTOTYPE_VARIANTS.length) % PROTOTYPE_VARIANTS.length
    onChange(PROTOTYPE_VARIANTS[nextIndex].key)
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        cycle(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        cycle(1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (import.meta.env.PROD) {
    return null
  }

  return (
    <div className="prototype-switcher" role="navigation" aria-label="Prototype Variant Switcher">
      <button
        type="button"
        className="prototype-switcher-btn"
        onClick={() => cycle(-1)}
        title="Previous variant (←)"
        aria-label="Previous variant"
      >
        ←
      </button>
      <span className="prototype-switcher-label">
        {PROTOTYPE_VARIANTS[index].label}
      </span>
      <button
        type="button"
        className="prototype-switcher-btn"
        onClick={() => cycle(1)}
        title="Next variant (→)"
        aria-label="Next variant"
      >
        →
      </button>
      <span className="prototype-switcher-divider" aria-hidden="true" />
      <button
        type="button"
        className={`prototype-demo-toggle ${useDemoData ? 'active' : ''}`}
        onClick={onToggleDemoData}
        title="Toggle between Demo Schedule (showcases multi-badges, transfer equivalency, missing reqs) and your Live Schedule"
      >
        {useDemoData ? 'Demo Schedule' : 'Live Schedule'}
      </button>
    </div>
  )
}
