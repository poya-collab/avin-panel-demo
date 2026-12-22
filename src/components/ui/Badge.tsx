import type { ReactNode } from 'react';

type BadgeTone = 'navy' | 'blue' | 'ice' | 'sage' | 'amber' | 'slate' | 'rose';

const TONE_CLASSES: Record<BadgeTone, string> = {
  navy: 'bg-slate-900 text-white border-slate-900',
  blue: 'bg-blue-900/10 text-blue-900 border-blue-200/80',
  ice: 'bg-sky-50 text-sky-800 border-sky-200/80',
  sage: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  rose: 'bg-orange-50 text-orange-800 border-orange-200/80',
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = 'slate', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
