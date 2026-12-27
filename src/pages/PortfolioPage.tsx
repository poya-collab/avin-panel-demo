import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, BarChart3, Edit3, Filter, Pill, Plus, Search, Trash2 } from 'lucide-react';
import type {
  CompanyId,
  DrugRecord,
  DrugStatus,
  DrugType,
  PortalDatabase,
  UserRole,
} from '../types';
import { getCompanyBrand } from '../data/brandConfig';
import { portfolioService } from '../services/portfolioService';
import { getLicenseExpiryStats } from '../utils/drugExpiry';
import { canManagePortfolio, type PermissionOverrides } from '../utils/permissions';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import { drugRecordSchema, type DrugRecordInput } from '../utils/schemas';
import { InfoTooltip, Tooltip } from '../components/common/Tooltip';
import { SubsidiaryIcon } from '../components/layout/SubsidiaryIcon';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

interface PortfolioPageProps {
  db: PortalDatabase;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  activeCompanyId: CompanyId | 'all';
  initialTypeFilter?: DrugType | 'all';
  initialExpiryFilter?: 'all' | 'expiring';
  onCompanyFilterChange: (companyId: CompanyId | 'all') => void;
  onNotify: (msg: string) => void;
}

const THERAPEUTIC_CATEGORIES: DrugRecord['therapeuticCategory'][] = [
  'انکولوژی',
  'قلبی و عروقی',
  'اعصاب و روان',
  'ایمونولوژی',
  'عمومی و تخصصی',
];

export function PortfolioPage({
  db,
  activeRole,
  permissionOverrides,
  activeCompanyId,
  initialTypeFilter = 'all',
  initialExpiryFilter = 'all',
  onCompanyFilterChange,
  onNotify,
}: PortfolioPageProps) {
  const canManage = canManagePortfolio(activeRole, permissionOverrides);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<DrugType | 'all'>(initialTypeFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<DrugStatus | 'all'>('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expiring'>(initialExpiryFilter);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DrugRecord | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<DrugRecordInput>({
    nameFa: '',
    genericName: '',
    therapeuticCategory: 'قلبی و عروقی',
    drugType: 'تولیدی',
    companyId: activeCompanyId === 'all' ? 'avin-darou' : activeCompanyId,
    licenseCode: 'AVN-IRC-9001',
    dosageForm: 'قرص',
    status: 'فعال',
    expiryJalali: '1408/09/15',
  });

  const scopedAll = useMemo(
    () =>
      activeCompanyId === 'all'
        ? db.drugPortfolio
        : db.drugPortfolio.filter((d) => d.companyId === activeCompanyId),
    [db.drugPortfolio, activeCompanyId],
  );

  const expiryStats = useMemo(() => getLicenseExpiryStats(scopedAll), [scopedAll]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedAll.filter((d) => {
      if (typeFilter !== 'all' && d.drugType !== typeFilter) return false;
      if (categoryFilter !== 'all' && d.therapeuticCategory !== categoryFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (expiryFilter === 'expiring' && !expiryStats.byDrugId.has(d.id)) return false;
      if (
        q &&
        !`${d.nameFa} ${d.genericName} ${d.licenseCode} ${d.dosageForm}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedAll, query, typeFilter, categoryFilter, statusFilter, expiryFilter, expiryStats]);

  const producedCount = scopedAll.filter((d) => d.drugType === 'تولیدی').length;
  const importedCount = scopedAll.filter((d) => d.drugType === 'وارداتی').length;
  const renewingCount = scopedAll.filter((d) => d.status === 'در حال تمدید').length;

  // Live visual analytics derived from the currently filtered list
  const filteredTotal = Math.max(1, filtered.length);
  const filteredProduced = filtered.filter((d) => d.drugType === 'تولیدی').length;
  const filteredImported = filtered.filter((d) => d.drugType === 'وارداتی').length;
  const producedPct = Math.round((filteredProduced / filteredTotal) * 100);
  const filteredActive = filtered.filter((d) => d.status === 'فعال').length;
  const filteredRenewing = filtered.filter((d) => d.status === 'در حال تمدید').length;
  const activeLicensePct = Math.round((filteredActive / filteredTotal) * 100);
  const categoryBreakdown = THERAPEUTIC_CATEGORIES.map((cat) => ({
    cat,
    count: filtered.filter((d) => d.therapeuticCategory === cat).length,
  }));
  const maxCatCount = Math.max(1, ...categoryBreakdown.map((c) => c.count));
  const companyBreakdown = db.companies.map((c) => ({
    company: c,
    count: filtered.filter((d) => d.companyId === c.id).length,
  }));
  const maxCompCount = Math.max(1, ...companyBreakdown.map((c) => c.count));

  const hasFilters =
    query.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    expiryFilter !== 'all';

  const openAdd = () => {
    setEditingId(null);
    setForm({
      nameFa: '',
      genericName: '',
      therapeuticCategory: 'قلبی و عروقی',
      drugType: 'تولیدی',
      companyId: activeCompanyId === 'all' ? 'avin-darou' : activeCompanyId,
      licenseCode: 'AVN-IRC-9001',
      dosageForm: 'قرص',
      status: 'فعال',
      expiryJalali: '1408/09/15',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (d: DrugRecord) => {
    setEditingId(d.id);
    setForm({
      nameFa: d.nameFa,
      genericName: d.genericName,
      therapeuticCategory: d.therapeuticCategory,
      drugType: d.drugType,
      companyId: d.companyId,
      licenseCode: d.licenseCode,
      dosageForm: d.dosageForm,
      status: d.status,
      expiryJalali: d.expiryJalali,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = drugRecordSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'اطلاعات دارو نامعتبر است');
      return;
    }
    try {
      if (editingId) {
        portfolioService.updateDrug(editingId, parsed.data, activeRole, permissionOverrides);
        onNotify('اطلاعات دارو به‌روزرسانی شد.');
      } else {
        portfolioService.addDrug(parsed.data, activeRole, permissionOverrides);
        onNotify('محصول جدید به سبد دارویی اضافه شد.');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی');
    }
  };

  const handleDelete = (d: DrugRecord) => {
    setDeleteTarget(d);
  };

  const confirmDeleteDrug = () => {
    if (!deleteTarget) return;
    try {
      portfolioService.deleteDrug(deleteTarget.id, activeRole, permissionOverrides);
      onNotify('محصول از سبد دارویی حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف محصول');
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4 animate-fade-up">
      {/* License Expiry Alerts Banner (90d critical / 180d warning) */}
      {expiryStats.totalExpiringCount > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs shadow-xs ${
            expiryStats.criticalCount > 0
              ? 'border-red-200 bg-red-50/80 text-red-900'
              : 'border-amber-200 bg-amber-50/80 text-amber-900'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle
              className={`h-4 w-4 shrink-0 ${
                expiryStats.criticalCount > 0 ? 'text-red-600' : 'text-amber-600'
              }`}
            />
            <span className="font-bold">هشدار انقضای پروانه‌های دارویی:</span>
            {expiryStats.criticalCount > 0 && (
              <Tooltip text="پروانه‌های با کمتر از ۹۰ روز اعتبار باقی‌مانده؛ نیاز به اقدام فوری">
                <span className="cursor-help rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                  {formatNumberFa(expiryStats.criticalCount)} مورد بحرانی (تا ۹۰ روز)
                </span>
              </Tooltip>
            )}
            {expiryStats.warningCount > 0 && (
              <Tooltip text="پروانه‌های با ۹۱ تا ۱۸۰ روز اعتبار؛ مناسب برای شروع فرآیند تمدید">
                <span className="cursor-help rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  {formatNumberFa(expiryStats.warningCount)} مورد هشدار (تا ۱۸۰ روز)
                </span>
              </Tooltip>
            )}
          </div>
          <Tooltip
            text="فیلتر سریع جدول برای نمایش فقط پروانه‌های نیازمند پیگیری تمدید"
            align="end"
          >
            <button
              type="button"
              onClick={() => setExpiryFilter((prev) => (prev === 'expiring' ? 'all' : 'expiring'))}
              className={`shrink-0 rounded-xl px-3.5 py-1.5 text-[11px] font-bold transition ${
                expiryFilter === 'expiring'
                  ? 'bg-slate-900 text-white'
                  : expiryStats.criticalCount > 0
                    ? 'bg-white text-red-800 ring-1 ring-red-200 hover:bg-red-100'
                    : 'bg-white text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100'
              }`}
            >
              {expiryFilter === 'expiring' ? 'نمایش همه پروانه‌ها' : 'فقط پروانه‌های در شرف انقضا'}
            </button>
          </Tooltip>
        </div>
      )}

      {/* KPI strip (clicking filters the portfolio) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setTypeFilter('all');
            setStatusFilter('all');
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <span className="text-xs font-semibold text-slate-500">کل محصولات سبد</span>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatNumberFa(scopedAll.length)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTypeFilter('تولیدی');
            setStatusFilter('all');
          }}
          className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
        >
          <span className="text-xs font-semibold text-emerald-800">داروهای تولیدی</span>
          <div className="mt-1.5 text-2xl font-bold text-emerald-950 tabular-nums">
            {formatNumberFa(producedCount)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTypeFilter('وارداتی');
            setStatusFilter('all');
          }}
          className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-4 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md"
        >
          <span className="text-xs font-semibold text-sky-900">داروهای وارداتی</span>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatNumberFa(importedCount)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTypeFilter('all');
            setStatusFilter('در حال تمدید');
          }}
          className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
        >
          <span className="text-xs font-semibold text-amber-800">در حال تمدید پروانه</span>
          <div className="mt-1.5 text-2xl font-bold text-amber-950 tabular-nums">
            {formatNumberFa(renewingCount)}
          </div>
        </button>
      </section>

      {/* Live Visual Analytics Panel */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">نمای تحلیلی سبد دارویی</h2>
              <p className="text-[11px] text-slate-500 tabular-nums">
                محاسبه زنده بر اساس {formatNumberFa(filtered.length)} قلم داروی فیلترشده
              </p>
            </div>
          </div>
          {filteredRenewing > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 tabular-nums">
              <AlertTriangle className="h-3.5 w-3.5" />
              {formatNumberFa(filteredRenewing)} پروانه نیازمند پیگیری تمدید
            </span>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {/* Produced vs Imported */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">تولیدی به وارداتی</span>
              <span className="font-bold text-blue-900 tabular-nums">
                {toPersianDigits(producedPct)}٪ تولیدی
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${producedPct}%` }}
              />
              <div
                className="h-full bg-sky-600 transition-all duration-500"
                style={{ width: `${100 - producedPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                تولیدی: {formatNumberFa(filteredProduced)}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-sky-900">
                <span className="h-2 w-2 rounded-full bg-sky-600" />
                وارداتی: {formatNumberFa(filteredImported)}
              </span>
            </div>
          </div>

          {/* License Status */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                <span>وضعیت پروانه‌ها</span>
                <InfoTooltip
                  text="نسبت پروانه‌های دارای اعتبار فعال به موارد در حال تمدید در فیلتر فعلی"
                  align="start"
                />
              </span>
              <span className="font-bold text-emerald-800 tabular-nums">
                {toPersianDigits(activeLicensePct)}٪ فعال
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${activeLicensePct}%` }}
              />
              <div
                className="h-full bg-amber-500 transition-all duration-500"
                style={{ width: `${100 - activeLicensePct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                فعال: {formatNumberFa(filteredActive)}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                در حال تمدید: {formatNumberFa(filteredRenewing)}
              </span>
            </div>
          </div>

          {/* Therapeutic Category Bars */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 text-xs font-bold text-slate-800">توزیع دسته‌های درمانی</div>
            <div className="space-y-1.5">
              {categoryBreakdown.map(({ cat, count }) => (
                <div key={cat} className="grid grid-cols-12 items-center gap-2 text-[10px]">
                  <span className="col-span-5 truncate font-medium text-slate-700">{cat}</span>
                  <div className="col-span-5 h-1.5 overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-blue-800 transition-all duration-500"
                      style={{ width: `${Math.round((count / maxCatCount) * 100)}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-left font-bold text-slate-900 tabular-nums">
                    {toPersianDigits(count)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Subsidiary Share */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 text-xs font-bold text-slate-800">سهم شرکت‌های تابعه</div>
            <div className="space-y-2">
              {companyBreakdown.map(({ company, count }) => {
                const brand = getCompanyBrand(company.id, db.companies);
                const pct = Math.round((count / maxCompCount) * 100);
                return (
                  <div key={company.id}>
                    <div className="mb-0.5 flex items-center justify-between text-[10px]">
                      <span className="truncate font-semibold text-slate-700">
                        {brand.shortName}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {toPersianDigits(count)} قلم
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${brand.primaryColor}, ${brand.accentColor})`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Filters bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-blue-900" />
            <h2 className="text-sm font-bold text-slate-900">فهرست محصولات و پروانه‌ها</h2>
            <Badge tone="ice" className="tabular-nums">
              {formatNumberFa(filtered.length)} قلم
            </Badge>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setTypeFilter('all');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                  setExpiryFilter('all');
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              <Plus className="h-4 w-4" />
              افزودن دارو
            </button>
          )}
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی نام یا کد پروانه..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <select
            value={activeCompanyId}
            onChange={(e) => onCompanyFilterChange(e.target.value as CompanyId | 'all')}
            aria-label="فیلتر شرکت"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">همه شرکت‌ها (هلدینگ)</option>
            {db.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameFa}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DrugType | 'all')}
            aria-label="فیلتر نوع"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">همه انواع (تولیدی و وارداتی)</option>
            <option value="تولیدی">تولیدی</option>
            <option value="وارداتی">وارداتی</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="فیلتر دسته درمانی"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">همه دسته‌های درمانی</option>
            {THERAPEUTIC_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="دارویی با این فیلتر یافت نشد"
          description="فیلتر شرکت، نوع یا دسته درمانی را تغییر دهید."
        />
      ) : (
        <>
          {/* Mobile Stacked Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {filtered.map((drug) => {
              const brand = getCompanyBrand(drug.companyId, db.companies);
              return (
                <article
                  key={drug.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900">{drug.nameFa}</h3>
                      <p className="text-[11px] text-slate-500">{drug.genericName}</p>
                    </div>
                    <Badge tone={drug.status === 'فعال' ? 'sage' : 'amber'}>{drug.status}</Badge>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Badge tone={drug.drugType === 'تولیدی' ? 'blue' : 'ice'}>
                      {drug.drugType}
                    </Badge>
                    <Badge tone="slate">{drug.therapeuticCategory}</Badge>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${brand.badgeSoftClass}`}
                    >
                      <SubsidiaryIcon iconKey={brand.iconKey} className="h-3 w-3" />
                      {brand.shortName}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                    <span className="whitespace-nowrap font-mono font-semibold text-blue-900">
                      {drug.licenseCode}
                    </span>
                    <span className="whitespace-nowrap tabular-nums">
                      انقضا: {toPersianDigits(drug.expiryJalali)}
                      {(() => {
                        const alert = expiryStats.byDrugId.get(drug.id);
                        if (!alert) return null;
                        return (
                          <span
                            className={`mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              alert.severity === 'critical'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {alert.severity === 'critical' ? 'بحرانی' : 'هشدار'}
                          </span>
                        );
                      })()}
                    </span>
                  </div>

                  {canManage && (
                    <div className="mt-2 flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(drug)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                        aria-label="ویرایش دارو"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(drug)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                        aria-label="حذف دارو"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-bold">نام دارو</th>
                    <th className="px-4 py-3 font-bold">دسته درمانی</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">نوع</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">شرکت مالک</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">کد پروانه</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">انقضا</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">وضعیت</th>
                    {canManage && <th className="whitespace-nowrap px-4 py-3 font-bold">عملیات</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((drug) => {
                    const brand = getCompanyBrand(drug.companyId, db.companies);
                    return (
                      <tr key={drug.id} className="transition hover:bg-sky-50/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${brand.badgeSoftClass}`}
                            >
                              <Pill className="h-4 w-4" />
                            </span>
                            <div>
                              <div className="font-bold text-slate-900">{drug.nameFa}</div>
                              <div className="text-[10px] text-slate-400">
                                {drug.genericName} • {drug.dosageForm}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{drug.therapeuticCategory}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={drug.drugType === 'تولیدی' ? 'blue' : 'ice'}>
                            {drug.drugType}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${brand.badgeSoftClass}`}
                          >
                            <SubsidiaryIcon iconKey={brand.iconKey} className="h-3 w-3" />
                            {brand.nameFa}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-blue-900">
                          {drug.licenseCode}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                          <div>{toPersianDigits(drug.expiryJalali)}</div>
                          {(() => {
                            const alert = expiryStats.byDrugId.get(drug.id);
                            if (!alert) return null;
                            return (
                              <div
                                className={`mt-0.5 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                  alert.severity === 'critical'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {alert.severity === 'critical' ? 'بحرانی' : 'هشدار'} (
                                {toPersianDigits(Math.max(0, alert.daysLeft))} روز)
                              </div>
                            );
                          })()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={drug.status === 'فعال' ? 'sage' : 'amber'}>
                            {drug.status}
                          </Badge>
                        </td>
                        {canManage && (
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(drug)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                                aria-label="ویرایش دارو"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(drug)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                                aria-label="حذف دارو"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add / Edit Drug Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'ویرایش محصول دارویی' : 'افزودن محصول جدید به سبد دارویی'}
        subtitle="ثبت اطلاعات محصول و پروانه ساخت یا ورود در سامانه"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نام فارسی محصول
              </label>
              <input
                type="text"
                value={form.nameFa}
                onChange={(e) => setForm({ ...form, nameFa: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نام ژنریک (انگلیسی)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.genericName}
                onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">شرکت مالک</label>
              <select
                value={form.companyId}
                onChange={(e) => setForm({ ...form, companyId: e.target.value as CompanyId })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {db.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFa}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نوع تامین</label>
              <select
                value={form.drugType}
                onChange={(e) => setForm({ ...form, drugType: e.target.value as DrugType })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                <option value="تولیدی">تولیدی</option>
                <option value="وارداتی">وارداتی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                وضعیت پروانه
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as DrugStatus })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                <option value="فعال">فعال</option>
                <option value="در حال تمدید">در حال تمدید</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">دسته درمانی</label>
              <select
                value={form.therapeuticCategory}
                onChange={(e) =>
                  setForm({
                    ...form,
                    therapeuticCategory: e.target.value as DrugRecord['therapeuticCategory'],
                  })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {THERAPEUTIC_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">شکل دارویی</label>
              <input
                type="text"
                value={form.dosageForm}
                onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">تاریخ انقضا</label>
              <input
                type="text"
                dir="ltr"
                value={form.expiryJalali}
                onChange={(e) => setForm({ ...form, expiryJalali: e.target.value })}
                placeholder="1408/09/15"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">کد پروانه</label>
            <input
              type="text"
              dir="ltr"
              value={form.licenseCode}
              onChange={(e) => setForm({ ...form, licenseCode: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
            />
          </div>

          {formError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              {editingId ? 'ذخیره تغییرات' : 'افزودن محصول'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="حذف محصول دارویی"
        message={`آیا از حذف «${deleteTarget?.nameFa ?? ''}» از سبد دارویی مطمئن هستید؟`}
        confirmLabel="حذف محصول"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteDrug}
      />
    </div>
  );
}
