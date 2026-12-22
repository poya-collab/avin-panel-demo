import { Building2, FlaskConical, Globe2, Pill, ShieldCheck, Sparkles } from 'lucide-react';
import type { BrandIconKey } from '../../types';

interface SubsidiaryIconProps {
  iconKey: BrandIconKey;
  className?: string;
}

export function SubsidiaryIcon({ iconKey, className = 'h-4 w-4' }: SubsidiaryIconProps) {
  if (iconKey === 'flask') return <FlaskConical className={className} />;
  if (iconKey === 'pill') return <Pill className={className} />;
  if (iconKey === 'globe') return <Globe2 className={className} />;
  if (iconKey === 'shield') return <ShieldCheck className={className} />;
  if (iconKey === 'sparkles') return <Sparkles className={className} />;
  return <Building2 className={className} />;
}
