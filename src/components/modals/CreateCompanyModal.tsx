import { useState, type FormEvent } from 'react';
import type { BrandIconKey, Company, UserRole } from '../../types';
import { companyService } from '../../services/companyService';
import { getTodayJalali } from '../../utils/jalali';
import { companyCreateSchema, type CompanyCreateInput } from '../../utils/schemas';
import { SubsidiaryIcon } from '../layout/SubsidiaryIcon';
import { Modal } from '../ui/Modal';

interface CreateCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRole: UserRole;
  onCreated: (company: Company) => void;
}

const COLOR_PRESETS = [
  { label: 'سرمه‌ای / نیلی', primary: '#1E3A8A', accent: '#4F46E5' },
  { label: 'آبی / فیروزه‌ای', primary: '#0369A1', accent: '#0D9488' },
  { label: 'سبز / زمردی', primary: '#065F46', accent: '#10B981' },
  { label: 'ذغالی / کهربایی', primary: '#0F172A', accent: '#D97706' },
  { label: 'بنفش / سرمه‌ای', primary: '#312E81', accent: '#7C3AED' },
];

const ICON_OPTIONS: Array<{ key: BrandIconKey; label: string }> = [
  { key: 'flask', label: 'آزمایشگاه / تولید' },
  { key: 'pill', label: 'دارو و درمان' },
  { key: 'globe', label: 'بین‌الملل' },
  { key: 'building', label: 'هلدینگ / ستاد' },
  { key: 'shield', label: 'کیفیت / انطباق' },
  { key: 'sparkles', label: 'نوآوری' },
];

export function CreateCompanyModal({
  isOpen,
  onClose,
  activeRole,
  onCreated,
}: CreateCompanyModalProps) {
  const currentJalaliYear = String(getTodayJalali().year);
  const [form, setForm] = useState<CompanyCreateInput>({
    nameFa: '',
    nameEn: '',
    code: '',
    establishedYear: currentJalaliYear,
    headquarters: 'تهران',
    focusArea: '',
    primaryColor: '#1E3A8A',
    accentColor: '#0284C7',
    iconKey: 'building',
  });
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = companyCreateSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'اطلاعات شرکت نامعتبر است');
      return;
    }
    try {
      const created = companyService.addCompany(parsed.data, activeRole);
      setForm({
        nameFa: '',
        nameEn: '',
        code: '',
        establishedYear: currentJalaliYear,
        headquarters: 'تهران',
        focusArea: '',
        primaryColor: '#1E3A8A',
        accentColor: '#0284C7',
        iconKey: 'building',
      });
      setError('');
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت شرکت جدید');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="افزودن شرکت تابعه جدید"
      subtitle="شرکت بلافاصله در انتخابگر شرکت، چارت سازمانی، سبد دارویی و مرکز ورود اطلاعات فعال می‌شود"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              نام فارسی شرکت
            </label>
            <input
              type="text"
              value={form.nameFa}
              onChange={(e) => setForm({ ...form, nameFa: e.target.value })}
              placeholder="مثلاً زیست‌داروی اوین"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">نام انگلیسی</label>
            <input
              type="text"
              dir="ltr"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              placeholder="Avin Biopharma"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">کد / اختصار</label>
            <input
              type="text"
              dir="ltr"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="ABP"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs uppercase outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">سال تأسیس</label>
            <input
              type="text"
              value={form.establishedYear}
              onChange={(e) => setForm({ ...form, establishedYear: e.target.value })}
              placeholder={currentJalaliYear}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">دفتر مرکزی</label>
            <input
              type="text"
              value={form.headquarters}
              onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            حوزه فعالیت و توضیح کوتاه
          </label>
          <input
            type="text"
            value={form.focusArea}
            onChange={(e) => setForm({ ...form, focusArea: e.target.value })}
            placeholder="تولید فرآورده‌های بیوتکنولوژی و مکمل‌های تخصصی"
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">رنگ برند</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => {
                const selected = form.primaryColor === preset.primary;
                return (
                  <button
                    key={preset.primary}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        primaryColor: preset.primary,
                        accentColor: preset.accent,
                      })
                    }
                    title={preset.label}
                    className={`h-8 w-8 rounded-xl transition ${selected ? 'ring-2 ring-sky-500 ring-offset-2' : 'opacity-85 hover:opacity-100'}`}
                    style={{
                      background: `linear-gradient(135deg, ${preset.primary}, ${preset.accent})`,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">آیکون شرکت</label>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  onClick={() => setForm({ ...form, iconKey: opt.key })}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                    form.iconKey === opt.key
                      ? 'border-blue-900 bg-sky-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <SubsidiaryIcon iconKey={opt.key} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            انصراف
          </button>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
          >
            ثبت شرکت جدید
          </button>
        </div>
      </form>
    </Modal>
  );
}
