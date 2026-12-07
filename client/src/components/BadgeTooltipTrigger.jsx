import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const TOOLTIP_OPEN_EVENT = 'degree-badge-tooltip-open';

/**
 * Accessible button trigger that renders a fixed-position document.body portal
 * tooltip on hover/focus and optionally pins open on click for overflow pills.
 */
function BadgeTooltipTrigger({
  children,
  tooltipContent,
  className = '',
  style,
  ariaLabel,
  pinnable = false,
  onClick,
}) {
  const [rect, setRect] = useState(null);
  const [isPinned, setIsPinned] = useState(false);
  const tooltipId = useId();
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);

  const isOpen = Boolean(rect && tooltipContent);

  const dismiss = useCallback(() => {
    setIsPinned(false);
    setRect(null);
  }, []);

  const open = useCallback(() => {
    if (!triggerRef.current || !tooltipContent) return;
    const r = triggerRef.current.getBoundingClientRect();
    setRect({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
    });
    window.dispatchEvent(new CustomEvent(TOOLTIP_OPEN_EVENT, { detail: tooltipId }));
  }, [tooltipContent, tooltipId]);

  useEffect(() => {
    const handleOtherTooltipOpen = (e) => {
      if (e.detail !== tooltipId) {
        dismiss();
      }
    };
    window.addEventListener(TOOLTIP_OPEN_EVENT, handleOtherTooltipOpen);
    return () => {
      window.removeEventListener(TOOLTIP_OPEN_EVENT, handleOtherTooltipOpen);
    };
  }, [dismiss, tooltipId]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        dismiss();
      }
    };

    const handleScroll = () => {
      dismiss();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, dismiss]);

  useEffect(() => {
    if (!isOpen || !isPinned) return undefined;

    const handleOutside = (e) => {
      if (triggerRef.current?.contains(e.target) || tooltipRef.current?.contains(e.target)) {
        return;
      }
      dismiss();
    };

    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('mousedown', handleOutside, true);
    document.addEventListener('click', handleOutside, true);

    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('mousedown', handleOutside, true);
      document.removeEventListener('click', handleOutside, true);
    };
  }, [isOpen, isPinned, dismiss]);

  const handleMouseEnter = () => {
    if (!isPinned) open();
  };

  const handleMouseLeave = () => {
    if (!isPinned) setRect(null);
  };

  const handleFocus = () => {
    if (!isPinned) open();
  };

  const handleBlur = () => {
    if (!isPinned) setRect(null);
  };

  const handleClick = (e) => {
    e.stopPropagation();
    if (pinnable) {
      if (isPinned) {
        dismiss();
      } else {
        setIsPinned(true);
        open();
      }
    } else {
      dismiss();
    }
    if (onClick) onClick(e);
  };

  let tooltipElement = null;
  if (isOpen) {
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const clampedLeft = Math.min(
      Math.max(rect.left + rect.width / 2, 140),
      Math.max(140, viewportWidth - 140)
    );
    const placeBelow = rect.top > 0 && rect.top < 72;
    const topPos = placeBelow ? rect.bottom + 8 : Math.max(rect.top - 8, 12);

    tooltipElement = createPortal(
      <div
        ref={tooltipRef}
        id={tooltipId}
        role="tooltip"
        className={`degree-badge-tooltip ${placeBelow ? 'placement-bottom' : 'placement-top'}${isPinned ? ' is-pinned' : ''}`}
        style={{
          position: 'fixed',
          left: `${clampedLeft}px`,
          top: `${topPos}px`,
        }}
      >
        {tooltipContent}
      </div>,
      document.body
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${className}${isPinned ? ' is-pinned' : ''}`}
        style={style}
        aria-label={ariaLabel}
        aria-describedby={isOpen ? tooltipId : undefined}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={handleClick}
      >
        {children}
      </button>
      {tooltipElement}
    </>
  );
}

export default BadgeTooltipTrigger;
