import type { CompanyId } from '../types';

export type BrandIconKey = 'flask' | 'pill' | 'globe' | 'building';

export interface BrandAssetConfig {
  id: 'group' | CompanyId;
  nameFa: string;
  nameEn: string;
  shortName: string;
  iconKey: BrandIconKey;
  /**
   * Relative path inside `public/` (must start with `./logos/` for GitHub Pages `base: './'`).
   * Set to `null` to render the clean minimalist SVG monogram fallback.
   * To replace or add a logo later: drop the image into `public/logos/` and update this single line.
   */
  logoPath: string | null;
  logoAlt: string;
  /** Minimalist fallback monogram shown when `logoPath` is null or unavailable */
  monogram: string;
  primaryColor: string;
  accentColor: string;
  surfaceBgClass: string;
  textAccentClass: string;
  borderAccentClass: string;
  badgeSoftClass: string;
}

export const GROUP_BRAND: BrandAssetConfig = {
  id: 'group',
  nameFa: 'گروه دارویی اوین',
  nameEn: 'Avin Pharma Group',
  shortName: 'هلدینگ اوین',
  iconKey: 'building',
  logoPath: './logos/avin-darou.jpg',
  logoAlt: 'لوگوی گروه دارویی اوین',
  monogram: 'AD',
  primaryColor: '#0F172A',
  accentColor: '#0284C7',
  surfaceBgClass: 'bg-white',
  textAccentClass: 'text-slate-900',
  borderAccentClass: 'border-slate-300',
  badgeSoftClass: 'bg-slate-100 text-slate-800 border-slate-200',
};

export const SUBSIDIARY_BRANDS: Record<CompanyId, BrandAssetConfig> = {
  'avin-darou': {
    id: 'avin-darou',
    nameFa: 'اوین دارو',
    nameEn: 'Avin Darou',
    shortName: 'اوین دارو',
    iconKey: 'flask',
    logoPath: './logos/avin-darou.jpg',
    logoAlt: 'لوگوی شرکت اوین دارو',
    monogram: 'AD',
    primaryColor: '#1E3A8A',
    accentColor: '#4F46E5',
    surfaceBgClass: 'bg-indigo-50',
    textAccentClass: 'text-indigo-900',
    borderAccentClass: 'border-indigo-200',
    badgeSoftClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  'darou-darman-pars': {
    id: 'darou-darman-pars',
    nameFa: 'دارو درمان پارس',
    nameEn: 'Darou Darman Pars',
    shortName: 'دارو درمان پارس',
    iconKey: 'pill',
    logoPath: null, // Drop PNG/WebP in public/logos/ and set e.g. './logos/darou-darman-pars.png'
    logoAlt: 'لوگوی شرکت دارو درمان پارس',
    monogram: 'DDP',
    primaryColor: '#0369A1',
    accentColor: '#0D9488',
    surfaceBgClass: 'bg-sky-50',
    textAccentClass: 'text-sky-900',
    borderAccentClass: 'border-sky-200',
    badgeSoftClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  'donya-darou-sepehr': {
    id: 'donya-darou-sepehr',
    nameFa: 'دنیادارو سپهر',
    nameEn: 'Donya Darou Sepehr',
    shortName: 'دنیادارو سپهر',
    iconKey: 'globe',
    logoPath: null, // Drop PNG/WebP in public/logos/ and set e.g. './logos/donya-darou-sepehr.png'
    logoAlt: 'لوگوی شرکت دنیادارو سپهر',
    monogram: 'DDS',
    primaryColor: '#065F46',
    accentColor: '#10B981',
    surfaceBgClass: 'bg-emerald-50',
    textAccentClass: 'text-emerald-900',
    borderAccentClass: 'border-emerald-200',
    badgeSoftClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
};

export function getCompanyBrand(companyId: CompanyId): BrandAssetConfig {
  return SUBSIDIARY_BRANDS[companyId];
}
