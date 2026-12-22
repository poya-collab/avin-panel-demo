import type { Company, UserRole } from '../types';
import { canCreateCompany } from '../utils/permissions';
import { companyCreateSchema, type CompanyCreateInput } from '../utils/schemas';
import { dataStore } from './dataStore';

function slugifyEn(nameEn: string, code: string): string {
  const slug = nameEn
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length >= 2) return slug;
  return `co-${code.toLowerCase()}`;
}

export const companyService = {
  addCompany(input: CompanyCreateInput, actorRole: UserRole): Company {
    if (!canCreateCompany(actorRole)) {
      throw new Error('فقط مدیر سیستم مجاز به تعریف شرکت تابعه جدید است.');
    }
    const parsed = companyCreateSchema.parse(input);
    const db = dataStore.getState();

    let id = slugifyEn(parsed.nameEn, parsed.code);
    if (db.companies.some((c) => c.id === id)) {
      id = `${id}-${Date.now().toString(36).slice(-3)}`;
    }

    if (db.companies.some((c) => c.code.toUpperCase() === parsed.code.toUpperCase())) {
      throw new Error(`کد اختصاری «${parsed.code}» قبلاً برای شرکت دیگری ثبت شده است.`);
    }

    const created: Company = {
      id,
      nameFa: parsed.nameFa,
      nameEn: parsed.nameEn,
      shortName: parsed.nameFa,
      code: parsed.code,
      monogram: parsed.code.slice(0, 3).toUpperCase(),
      iconKey: parsed.iconKey,
      primaryColor: parsed.primaryColor,
      accentColor: parsed.accentColor,
      logoPath: null,
      tagline: parsed.focusArea,
      focusArea: parsed.focusArea,
      establishedYear: parsed.establishedYear,
      headquarters: parsed.headquarters,
      accentClass: 'from-slate-900 to-blue-900',
      badgeBgClass: 'bg-slate-100',
      badgeTextClass: 'text-slate-900',
      producedDrugs: 0,
      importedDrugs: 0,
    };

    dataStore.update((current) => ({
      ...current,
      companies: [...current.companies, created],
    }));
    return created;
  },
};
