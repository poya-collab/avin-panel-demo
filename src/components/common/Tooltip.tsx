import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

interface TooltipProps {
  text: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
}

const GAP = 8;
const VIEWPORT_MARGIN = 10;

/**
 * Portal-rendered, accessible hover/focus tooltip (`z-[9999]`, `position: fixed`).
 * Escapes any sidebar, card, modal, or `overflow-hidden` stacking context and
 * stays clamped inside the viewport.
 */
export function Tooltip({
  text,
  children,
  position = 'top',
  align = 'center',
  className = '',
}: TooltipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const bubbleEl = bubbleRef.current;
    if (!triggerEl || !bubbleEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const bubbleRect = bubbleEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Horizontal alignment (RTL-aware: start = right edge, end = left edge)
    let left: number;
    if (align === 'start') {
      left = triggerRect.right - bubbleRect.width;
    } else if (align === 'end') {
      left = triggerRect.left;
    } else {
      left = triggerRect.left + triggerRect.width / 2 - bubbleRect.width / 2;
    }
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - bubbleRect.width - VIEWPORT_MARGIN, left));

    // Vertical placement with automatic flip when near viewport edge
    const preferTop = position === 'top';
    const topPos = triggerRect.top - bubbleRect.height - GAP;
    const bottomPos = triggerRect.bottom + GAP;

    let top: number;
    if (preferTop) {
      top = topPos >= VIEWPORT_MARGIN ? topPos : bottomPos;
    } else {
      top = bottomPos + bubbleRect.height <= vh - VIEWPORT_MARGIN ? bottomPos : topPos;
    }
    top = Math.max(VIEWPORT_MARGIN, Math.min(vh - bubbleRect.height - VIEWPORT_MARGIN, top));

    setCoords({ top, left, ready: true });
  }, [position, align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, text, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleDismiss = () => setOpen(false);
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, [open]);

  return (
    <>
      <span
        ref={triggerRef}
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => {
          setOpen(false);
          setCoords((prev) => ({ ...prev, ready: false }));
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setCoords((prev) => ({ ...prev, ready: false }));
        }}
        className={`inline-flex items-center ${className}`}
      >
        {children}
      </span>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={bubbleRef}
            id={id}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              visibility: coords.ready ? 'visible' : 'hidden',
            }}
            className="pointer-events-none z-[9999] w-max max-w-[260px] rounded-xl bg-slate-900 px-3 py-1.5 text-right text-[11px] font-medium leading-5 text-white shadow-xl ring-1 ring-white/10 whitespace-normal animate-fade-in"
          >
            {text}
          </span>,
          document.body,
        )}
    </>
  );
}

interface InfoTooltipProps {
  text: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
  iconClassName?: string;
}

export function InfoTooltip({
  text,
  position = 'top',
  align = 'center',
  className = '',
  iconClassName = 'h-3.5 w-3.5 text-slate-400 hover:text-blue-900',
}: InfoTooltipProps) {
  return (
    <Tooltip text={text} position={position} align={align} className={className}>
      <span
        tabIndex={0}
        aria-label={text}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
        }}
        className="inline-flex cursor-help items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <Info className={iconClassName} />
      </span>
    </Tooltip>
  );
}
