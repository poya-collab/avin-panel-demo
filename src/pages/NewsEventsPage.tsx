import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CalendarPlus,
  Edit3,
  Filter,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  CompanyId,
  EventCategory,
  NewsEvent,
  PharmaCategory,
  PortalDatabase,
  UserRole,
} from '../types';
import { dashboardService } from '../services/dashboardService';
import { formatJalaliDisplay, formatJalaliKey, getTodayJalali } from '../utils/jalali';
import { hasPermission } from '../utils/permissions';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import { newsEventSchema, type NewsEventInput } from '../utils/schemas';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

interface NewsEventsPageProps {
  db: PortalDatabase;
  activeRole: UserRole;
  onAddToCalendar: (event: NewsEvent) => void;
}

const EVENT_TYPES: EventCategory[] = [
  'گردهمایی',
  'نمایشگاه',
  'کنگره علمی',
  'خبر سازمانی',
  'آموزشی',
];

const PHARMA_CATEGORIES: PharmaCategory[] = [
  'انکولوژی',
  'قلبی و عروقی',
  'اعصاب و روان',
  'ایمونولوژی',
  'عمومی و سازمانی',
];

const BANNER_TONES = {
  navy: 'from-slate-900 to-blue-900',
  ocean: 'from-sky-900 to-cyan-700',
  sage: 'from-emerald-900 to-teal-700',
  amber: 'from-slate-900 to-amber-700',
};

const CURRENT_JALALI = getTodayJalali();
const EMPTY_FORM: NewsEventInput = {
  title: '',
  summary: '',
  content: '',
  year: String(CURRENT_JALALI.year),
  dateLabel: formatJalaliDisplay(formatJalaliKey(CURRENT_JALALI)),
  location: 'دفتر مرکزی گروه اوین',
  eventType: 'خبر سازمانی',
  pharmaCategory: 'عمومی و سازمانی',
  companyId: 'group',
  bannerTone: 'navy',
  featured: false,
  attendeesCount: 50,
};

export function NewsEventsPage({ db, activeRole, onAddToCalendar }: NewsEventsPageProps) {
  const canManage = hasPermission(activeRole, 'events:manage');
  const canToggleFeatured = activeRole === 'admin' || activeRole === 'hr';

  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [pharmaFilter, setPharmaFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<NewsEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NewsEvent | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NewsEventInput>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const years = useMemo(
    () =>
      Array.from(new Set(db.newsEvents.map((e) => e.year)))
        .sort()
        .reverse(),
    [db.newsEvents],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.newsEvents.filter((evt) => {
      if (yearFilter !== 'all' && evt.year !== yearFilter) return false;
      if (typeFilter !== 'all' && evt.eventType !== typeFilter) return false;
      if (pharmaFilter !== 'all' && evt.pharmaCategory !== pharmaFilter) return false;
      if (q && !`${evt.title} ${evt.summary} ${evt.location}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.newsEvents, query, yearFilter, typeFilter, pharmaFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (evt: NewsEvent) => {
    setEditingId(evt.id);
    setForm({
      title: evt.title,
      summary: evt.summary,
      content: evt.content,
      year: evt.year,
      dateLabel: evt.dateLabel,
      location: evt.location,
      eventType: evt.eventType,
      pharmaCategory: evt.pharmaCategory,
      companyId: evt.companyId,
      bannerTone: evt.bannerTone,
      featured: evt.featured,
      attendeesCount: evt.attendeesCount,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = newsEventSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'اطلاعات نامعتبر است');
      return;
    }
    if (editingId) {
      dashboardService.updateNewsEvent(editingId, parsed.data);
    } else {
      dashboardService.addNewsEvent(parsed.data);
    }
    setFormOpen(false);
  };

  const companyName = (id: CompanyId | 'group') => {
    if (id === 'group') return 'گروه دارویی اوین';
    return db.companies.find((c) => c.id === id)?.nameFa ?? id;
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Filters Header */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-blue-900" />
            <h2 className="text-sm font-bold text-slate-900">فیلتر اخبار و رویدادها</h2>
            <Badge tone="ice" className="tabular-nums">
              {formatNumberFa(filtered.length)} مورد
            </Badge>
            {(query.trim() !== '' ||
              yearFilter !== 'all' ||
              typeFilter !== 'all' ||
              pharmaFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setYearFilter('all');
                  setTypeFilter('all');
                  setPharmaFilter('all');
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-900"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن خبر / رویداد</span>
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در عنوان یا محل..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="فیلتر سال"
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-900 focus:bg-white"
          >
            <option value="all">همه سال‌ها</option>
            {years.map((y) => (
              <option key={y} value={y}>
                سال {toPersianDigits(y)}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="فیلتر نوع رویداد"
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-900 focus:bg-white"
          >
            <option value="all">همه انواع رویداد</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={pharmaFilter}
            onChange={(e) => setPharmaFilter(e.target.value)}
            aria-label="فیلتر دسته دارویی"
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-900 focus:bg-white"
          >
            <option value="all">همه دسته‌های دارویی</option>
            {PHARMA_CATEGORIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="موردی با این فیلترها پیدا نشد"
          description="فیلترهای سال، نوع رویداد یا دسته دارویی را تغییر دهید یا رویداد تازه‌ای ثبت کنید."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((evt) => (
            <article
              key={evt.id}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition hover:border-sky-200 hover:shadow-md"
            >
              <div
                className={`relative flex h-32 flex-col justify-between bg-gradient-to-l ${BANNER_TONES[evt.bannerTone]} p-4 text-white`}
              >
                <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-40" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                    {evt.eventType}
                  </span>
                  {evt.featured && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                      ویژه
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex items-center justify-between text-[11px] text-sky-100">
                  <span>{companyName(evt.companyId)}</span>
                  <span className="tabular-nums">{toPersianDigits(evt.year)}</span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  <Badge tone="blue">{evt.pharmaCategory}</Badge>
                </div>
                <h3 className="line-clamp-2 text-sm leading-6 font-extrabold text-slate-900">
                  {evt.title}
                </h3>
                <p className="mt-2 line-clamp-3 flex-1 text-xs leading-6 text-slate-600">
                  {evt.summary}
                </p>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span className="tabular-nums">{evt.dateLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{evt.location}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {formatNumberFa(evt.attendeesCount)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(evt)}
                    className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-sky-50 hover:text-blue-900"
                  >
                    جزئیات کامل
                  </button>
                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(evt)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-blue-900"
                        aria-label="ویرایش"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(evt)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-700"
                        aria-label="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? ''}
        subtitle={
          selectedEvent
            ? `${companyName(selectedEvent.companyId)} • ${selectedEvent.dateLabel}`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {selectedEvent && (
          <div className="grid gap-4 md:grid-cols-12">
            <div className="space-y-3 md:col-span-8">
              <div className="flex flex-wrap gap-2">
                <Badge tone="navy">{selectedEvent.eventType}</Badge>
                <Badge tone="blue">{selectedEvent.pharmaCategory}</Badge>
                <Badge tone="ice">{selectedEvent.location}</Badge>
                {selectedEvent.featured && <Badge tone="amber">بنر صفحه اصلی</Badge>}
              </div>
              <p className="text-sm leading-7 text-slate-700">{selectedEvent.content}</p>
            </div>
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 tabular-nums md:col-span-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>شرکت:</span>
                  <strong className="text-slate-900">{companyName(selectedEvent.companyId)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>تاریخ:</span>
                  <strong className="text-slate-900">{selectedEvent.dateLabel}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>حاضرین:</span>
                  <strong className="text-slate-900">
                    {formatNumberFa(selectedEvent.attendeesCount)} نفر
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddToCalendar(selectedEvent)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-amber-300" />
                <span>افزودن به تقویم</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'ویرایش خبر / رویداد' : 'افزودن خبر یا رویداد جدید'}
        subtitle="ثبت و مدیریت رویدادها و بنرهای صفحه اصلی"
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="grid gap-3.5 md:grid-cols-2" noValidate>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">سال شمسی</label>
              <input
                type="text"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تاریخ نمایشی
              </label>
              <input
                type="text"
                value={form.dateLabel}
                onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تعداد حاضرین
              </label>
              <input
                type="number"
                value={form.attendeesCount}
                onChange={(e) => setForm({ ...form, attendeesCount: Number(e.target.value) })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نوع رویداد</label>
              <select
                value={form.eventType}
                onChange={(e) => setForm({ ...form, eventType: e.target.value as EventCategory })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">دسته دارویی</label>
              <select
                value={form.pharmaCategory}
                onChange={(e) =>
                  setForm({ ...form, pharmaCategory: e.target.value as PharmaCategory })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                {PHARMA_CATEGORIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">شرکت</label>
              <select
                value={form.companyId}
                onChange={(e) =>
                  setForm({ ...form, companyId: e.target.value as CompanyId | 'group' })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                <option value="group">کل گروه دارویی اوین</option>
                {db.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFa}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">محل برگزاری</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">رنگ بنر</label>
            <select
              value={form.bannerTone}
              onChange={(e) =>
                setForm({
                  ...form,
                  bannerTone: e.target.value as NewsEventInput['bannerTone'],
                })
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
            >
              <option value="navy">سرمه‌ای</option>
              <option value="ocean">آبی اقیانوسی</option>
              <option value="sage">سبز ملایم</option>
              <option value="amber">کهربایی تیره</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">خلاصه کوتاه</label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">شرح کامل</label>
            <textarea
              rows={3}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          {canToggleFeatured && (
            <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 md:col-span-2">
              <div>
                <div className="text-xs font-bold text-slate-900">نمایش در بنر صفحه اصلی</div>
                <div className="text-[11px] text-slate-500">
                  در اسلایدر ویژه پیشخوان برای مدیران و همکاران نمایش داده می‌شود.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.featured}
                aria-label="نمایش در بنر صفحه اصلی"
                onClick={() => setForm({ ...form, featured: !form.featured })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                  form.featured ? 'bg-blue-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                    form.featured ? '-translate-x-6' : '-translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-orange-50 px-3.5 py-2 text-xs font-medium text-orange-800 md:col-span-2">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 md:col-span-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              ذخیره تغییرات
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="حذف خبر یا رویداد"
        message={`آیا از حذف «${deleteTarget?.title ?? ''}» مطمئن هستید؟`}
        confirmLabel="حذف رویداد"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            dashboardService.deleteNewsEvent(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
