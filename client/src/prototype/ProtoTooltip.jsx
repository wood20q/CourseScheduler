/* PROTOTYPE ONLY — Fixed-position tooltip portal so badges never clip inside overflow:hidden cards */
import { useState, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function ProtoTooltipTrigger({
  children,
  tooltipContent,
  className = '',
  style = undefined,
  ariaLabel = undefined,
}) {
  const [rect, setRect] = useState(null)
  const triggerRef = useRef(null)

  const show = () => {
    if (triggerRef.current) {
      setRect(triggerRef.current.getBoundingClientRect())
    }
  }

  const hide = () => setRect(null)

  return (
    <>
      <span
        ref={triggerRef}
        className={className}
        style={style}
        tabIndex={0}
        aria-label={ariaLabel}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {rect &&
        tooltipContent &&
        createPortal(
          <div
            className="proto-floating-tooltip"
            role="tooltip"
            style={{
              left: `${Math.min(Math.max(rect.left + rect.width / 2, 130), window.innerWidth - 130)}px`,
              top: `${Math.max(rect.top - 8, 12)}px`,
            }}
          >
            {tooltipContent}
          </div>,
          document.body
        )}
    </>
  )
}
