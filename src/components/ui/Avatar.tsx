interface AvatarProps {
  initials: string;
  colorClass?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  title?: string;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-2xl',
};

export function Avatar({
  initials,
  colorClass = 'bg-slate-800 text-white',
  size = 'md',
  title,
  className = '',
}: AvatarProps) {
  return (
    <div
      title={title}
      aria-label={title}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl font-bold shadow-sm select-none ${SIZE_CLASSES[size]} ${colorClass} ${className}`}
    >
      {initials}
    </div>
  );
}
