import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  GraduationCap,
  Heart,
  Layers,
  Users,
  X,
} from 'lucide-react';
import type { CompanyId, EducationLevel, PortalDatabase, RouteId } from '../../types';
import { getCompanyBrand } from '../../data/brandConfig';
import { formatNumberFa, toPersianDigits } from '../../utils/persian';
import { SubsidiaryIcon } from '../layout/SubsidiaryIcon';

interface HrAnalyticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  db: PortalDatabase;
  activeCompanyId: CompanyId | 'all';
  onNavigateOrgChart: (companyId: CompanyId | 'all', route: RouteId) => void;
}

const AGE_BRACKETS = [
  { label: '۲۰ تا ۲۹ سال', min: 20, max: 29, color: 'bg-sky-500' },
  { label: '۳۰ تا ۳۹ سال', min: 30, max: 39, color: 'bg-blue-800' },
  { label: '۴۰ تا ۴۹ سال', min: 40, max: 49, color: 'bg-slate-900' },
  { label: '۵۰ سال به بالا', min: 50, max: 120, color: 'bg-emerald-600' },
];

const EDUCATION_LEVELS: Array<{ label: EducationLevel; color: string }> = [
  { label: 'دیپلم', color: 'bg-slate-400' },
  { label: 'کارشناسی', color: 'bg-sky-500' },
  { label: 'کارشناسی ارشد', color: 'bg-blue-800' },
  { label: 'دکتری/تخصصی', color: 'bg-emerald-600' },
];

const TENURE_BRACKETS = [
  { label: 'زیر ۱ سال', minDays: 0, maxDays: 364, color: 'bg-amber-500' },
  { label: '۱ تا ۳ سال', minDays: 365, maxDays: 1094, color: 'bg-sky-600' },
  { label: '۳ تا ۵ سال', minDays: 1095, maxDays: 1824, color: 'bg-blue-800' },
  { label: 'بالای ۵ سال', minDays: 1825, maxDays: 99999, color: 'bg-slate-900' },
];

export function HrAnalyticsDrawer({
  isOpen,
  onClose,
  db,
  activeCompanyId,
  onNavigateOrgChart,
}: HrAnalyticsDrawerProps) {
  if (!isOpen) return null;

  const scopedEmployees =
    activeCompanyId === 'all'
      ? db.employees
      : db.employees.filter((e) => e.memberships.some((m) => m.companyId === activeCompanyId));

  const totalCount = Math.max(1, scopedEmployees.length);
  const avgAge = Math.round(scopedEmployees.reduce((sum, e) => sum + e.age, 0) / totalCount);
  const multiCompanyCount = scopedEmployees.filter((e) => e.memberships.length > 1).length;

  const femaleCount = scopedEmployees.filter((e) => e.gender === 'زن').length;
  const maleCount = scopedEmployees.filter((e) => e.gender === 'مرد').length;
  const femalePct = Math.round((femaleCount / totalCount) * 100);

  const marriedCount = scopedEmployees.filter((e) => e.maritalStatus === 'متأهل').length;
  const singleCount = scopedEmployees.filter((e) => e.maritalStatus === 'مجرد').length;
  const marriedPct = Math.round((marriedCount / totalCount) * 100);

  const managerIds = new Set(db.departments.map((d) => d.headEmployeeId).filter(Boolean));
  const managersCount = scopedEmployees.filter(
    (e) => e.systemRole === 'admin' || e.systemRole === 'manager' || managerIds.has(e.id),
  ).length;
  const specialistsCount = Math.max(0, scopedEmployees.length - managersCount);
  const mgrRatio =
    managersCount > 0 ? (specialistsCount / managersCount).toFixed(1).replace(/\.0$/, '') : '0';
  const managersPct = Math.round((managersCount / totalCount) * 100);

  const deptCounts = db.departments
    .filter((d) => activeCompanyId === 'all' || d.companyId === activeCompanyId)
    .map((d) => ({
      id: d.id,
      name: d.name,
      companyId: d.companyId,
      count: db.employees.filter((e) => e.memberships.some((m) => m.departmentId === d.id)).length,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);

  const maxBracketCount = Math.max(
    1,
    ...AGE_BRACKETS.map(
      (b) => scopedEmployees.filter((e) => e.age >= b.min && e.age <= b.max).length,
    ),
  );

  const maxEduCount = Math.max(
    1,
    ...EDUCATION_LEVELS.map(
      (ed) => scopedEmployees.filter((e) => e.educationLevel === ed.label).length,
    ),
  );

  const maxTenureCount = Math.max(
    1,
    ...TENURE_BRACKETS.map(
      (t) =>
        scopedEmployees.filter((e) => e.daysAtCompany >= t.minDays && e.daysAtCompany <= t.maxDays)
          .length,
    ),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تحلیل سرمایه انسانی"
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl animate-drawer-rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <BarChart3 className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold">تحلیل ساختار تیم و منابع انسانی</h3>
              <p className="text-[11px] text-slate-300">
                {activeCompanyId === 'all'
                  ? 'نمای تلفیقی هلدینگ اوین'
                  : getCompanyBrand(activeCompanyId, db.companies).nameFa}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Summary mini KPIs */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="text-[10px] font-semibold text-slate-500">پرسنل فعال</div>
              <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {formatNumberFa(scopedEmployees.length)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="text-[10px] font-semibold text-slate-500">میانگین سنی</div>
              <div className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
                {formatNumberFa(avgAge)}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-center">
              <div className="text-[10px] font-semibold text-amber-800">چندشرکتی</div>
              <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
                {formatNumberFa(multiCompanyCount)}
              </div>
            </div>
          </div>

          {/* Education Level */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <GraduationCap className="h-4 w-4 text-blue-900" />
              مقطع تحصیلی
            </h4>
            <div className="space-y-2.5">
              {EDUCATION_LEVELS.map((ed) => {
                const count = scopedEmployees.filter((e) => e.educationLevel === ed.label).length;
                const widthPct = Math.round((count / maxEduCount) * 100);
                return (
                  <div key={ed.label}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">{ed.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {toPersianDigits(count)} نفر (
                        {toPersianDigits(Math.round((count / totalCount) * 100))}٪)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${ed.color}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Gender & Marital Status */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Users className="h-4 w-4 text-sky-700" />
                نسبت جنسیت
              </h4>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-sky-100">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${femalePct}%` }}
                />
                <div
                  className="h-full bg-blue-900 transition-all duration-500"
                  style={{ width: `${100 - femalePct}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  زن: {toPersianDigits(femaleCount)} ({toPersianDigits(femalePct)}٪)
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-blue-900">
                  <span className="h-2 w-2 rounded-full bg-blue-900" />
                  مرد: {toPersianDigits(maleCount)} ({toPersianDigits(100 - femalePct)}٪)
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Heart className="h-4 w-4 text-amber-600" />
                وضعیت تأهل
              </h4>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${marriedPct}%` }}
                />
                <div
                  className="h-full bg-slate-600 transition-all duration-500"
                  style={{ width: `${100 - marriedPct}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  متأهل: {toPersianDigits(marriedCount)} ({toPersianDigits(marriedPct)}٪)
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span className="h-2 w-2 rounded-full bg-slate-600" />
                  مجرد: {toPersianDigits(singleCount)} ({toPersianDigits(100 - marriedPct)}٪)
                </span>
              </div>
            </div>
          </div>

          {/* Manager to Specialist Ratio */}
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-blue-950">
                <Briefcase className="h-4 w-4 text-blue-900" />
                نسبت مدیر به کارشناس
              </h4>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-blue-900 ring-1 ring-sky-200 tabular-nums">
                ۱ به {toPersianDigits(mgrRatio)}
              </span>
            </div>
            <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-white ring-1 ring-sky-200/70">
              <div
                className="h-full bg-slate-900 transition-all duration-500"
                style={{ width: `${managersPct}%` }}
              />
              <div
                className="h-full bg-sky-500 transition-all duration-500"
                style={{ width: `${100 - managersPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
              <span className="font-semibold text-slate-800">
                مدیران و سرپرستان: {toPersianDigits(managersCount)} نفر
              </span>
              <span className="font-semibold text-sky-900">
                کارشناسان: {toPersianDigits(specialistsCount)} نفر
              </span>
            </div>
          </div>

          {/* Tenure */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <BarChart3 className="h-4 w-4 text-amber-600" />
              سابقه همکاری (Tenure)
            </h4>
            <div className="space-y-2.5">
              {TENURE_BRACKETS.map((t) => {
                const count = scopedEmployees.filter(
                  (e) => e.daysAtCompany >= t.minDays && e.daysAtCompany <= t.maxDays,
                ).length;
                const widthPct = Math.round((count / maxTenureCount) * 100);
                return (
                  <div key={t.label}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">{t.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {toPersianDigits(count)} نفر
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${t.color}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Headcount by subsidiary */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Users className="h-4 w-4 text-blue-900" />
              توزیع پرسنل در شرکت‌های تابعه
            </h4>
            <div className="space-y-2">
              {db.companies.map((c) => {
                const brand = getCompanyBrand(c.id, db.companies);
                const count = db.employees.filter((e) =>
                  e.memberships.some((m) => m.companyId === c.id),
                ).length;
                const pct = Math.round((count / Math.max(1, db.employees.length)) * 100);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onNavigateOrgChart(c.id, 'org-chart');
                      onClose();
                    }}
                    className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-right transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-bold text-slate-900">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg border ${brand.badgeSoftClass}`}
                        >
                          <SubsidiaryIcon iconKey={brand.iconKey} className="h-3.5 w-3.5" />
                        </span>
                        {brand.nameFa}
                      </span>
                      <span className="font-bold text-slate-700 tabular-nums">
                        {formatNumberFa(count)} نفر
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${brand.primaryColor}, ${brand.accentColor})`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Age bracket bars */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <BarChart3 className="h-4 w-4 text-emerald-700" />
              هرم سنی همکاران
            </h4>
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              {AGE_BRACKETS.map((b) => {
                const count = scopedEmployees.filter(
                  (e) => e.age >= b.min && e.age <= b.max,
                ).length;
                const widthPct = Math.round((count / maxBracketCount) * 100);
                return (
                  <div key={b.label}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">{b.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {toPersianDigits(count)} نفر
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${b.color}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Department breakdown */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Layers className="h-4 w-4 text-indigo-700" />
              تراکم واحدهای سازمانی
            </h4>
            <div className="space-y-1.5">
              {deptCounts.map((d) => {
                const brand = getCompanyBrand(d.companyId, db.companies);
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-800">{d.name}</div>
                      <div className="text-[10px] text-slate-400">{brand.shortName}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 tabular-nums">
                      {toPersianDigits(d.count)} نفر
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 p-4">
          <button
            type="button"
            onClick={() => {
              onNavigateOrgChart(activeCompanyId, 'org-chart');
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
          >
            <span>مشاهده کامل در چارت سازمانی</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
