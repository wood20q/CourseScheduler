import { useEffect } from 'react'

export const PROTOTYPE_VARIANTS = [
  { key: 'A', label: 'A (Workspace Tab)' },
  { key: 'B', label: 'B (Right Drawer)' },
  { key: 'C', label: 'C (Bottom Split-Pane)' },
  { key: 'D', label: 'D (Centered B)' },
]

export default function PrototypeSwitcher({ current, onChange }) {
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
    </div>
  )
}
