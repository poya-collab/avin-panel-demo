import { useId, type ReactNode } from 'react';
import { Info } from 'lucide-react';

interface TooltipProps {
  text: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
}

/**
 * Lightweight, accessible hover/focus tooltip for concise Persian UX hints.
 * Uses pure CSS transitions with a non-button wrapper so it can safely wrap
 * badges, headings, and buttons without nesting interactive elements.
 */
export function Tooltip({
  text,
  children,
  position = 'top',
  align = 'center',
  className = '',
}: TooltipProps) {
  const id = useId();
  const posClass = position === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const alignClass =
    align === 'start' ? 'right-0' : align === 'end' ? 'left-0' : 'left-1/2 -translate-x-1/2';

  return (
    <span className={`group/tip relative inline-flex items-center ${className}`}>
      <span aria-describedby={id} className="inline-flex items-center">
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none invisible absolute z-40 w-max max-w-[240px] rounded-xl bg-slate-900 px-3 py-1.5 text-right text-[11px] font-medium leading-5 text-white opacity-0 shadow-lg transition-all duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 whitespace-normal ${posClass} ${alignClass}`}
      >
        {text}
      </span>
    </span>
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
