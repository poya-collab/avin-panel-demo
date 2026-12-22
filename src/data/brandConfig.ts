import type { CompanyId } from '../types';

export interface BrandAssetConfig {
  id: 'group' | CompanyId;
  nameFa: string;
  nameEn: string;
  shortName: string;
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
}

export const GROUP_BRAND: BrandAssetConfig = {
  id: 'group',
  nameFa: 'گروه دارویی اوین',
  nameEn: 'Avin Pharma Group',
  shortName: 'اوین',
  logoPath: './logos/avin-darou.jpg',
  logoAlt: 'لوگوی گروه دارویی اوین',
  monogram: 'AD',
  primaryColor: '#0F172A',
  accentColor: '#0284C7',
  surfaceBgClass: 'bg-white',
  textAccentClass: 'text-blue-900',
};

export const SUBSIDIARY_BRANDS: Record<CompanyId, BrandAssetConfig> = {
  'avin-darou': {
    id: 'avin-darou',
    nameFa: 'اوین دارو',
    nameEn: 'Avin Darou',
    shortName: 'اوین دارو',
    logoPath: './logos/avin-darou.jpg',
    logoAlt: 'لوگوی شرکت اوین دارو',
    monogram: 'AD',
    primaryColor: '#005187',
    accentColor: '#06B6D4',
    surfaceBgClass: 'bg-white',
    textAccentClass: 'text-blue-900',
  },
  'darou-darman-pars': {
    id: 'darou-darman-pars',
    nameFa: 'دارو درمان پارس',
    nameEn: 'Darou Darman Pars',
    shortName: 'دارو درمان پارس',
    logoPath: null, // Drop PNG/WebP in public/logos/ and set e.g. './logos/darou-darman-pars.png'
    logoAlt: 'لوگوی شرکت دارو درمان پارس',
    monogram: 'DDP',
    primaryColor: '#0C4A6E',
    accentColor: '#38BDF8',
    surfaceBgClass: 'bg-sky-50',
    textAccentClass: 'text-sky-900',
  },
  'donya-darou-sepehr': {
    id: 'donya-darou-sepehr',
    nameFa: 'دنیادارو سپهر',
    nameEn: 'Donya Darou Sepehr',
    shortName: 'دنیادارو سپهر',
    logoPath: null, // Drop PNG/WebP in public/logos/ and set e.g. './logos/donya-darou-sepehr.png'
    logoAlt: 'لوگوی شرکت دنیادارو سپهر',
    monogram: 'DDS',
    primaryColor: '#065F46',
    accentColor: '#10B981',
    surfaceBgClass: 'bg-emerald-50',
    textAccentClass: 'text-emerald-900',
  },
};

export function getCompanyBrand(companyId: CompanyId): BrandAssetConfig {
  return SUBSIDIARY_BRANDS[companyId];
}
