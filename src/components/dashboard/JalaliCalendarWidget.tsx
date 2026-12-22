import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Maximize2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  CalendarEvent,
  CalendarEventCategory,
  CalendarEventScope,
  Company,
  CompanyId,
  UserRole,
} from '../../types';
import { calendarService } from '../../services/calendarService';
import {
  formatJalaliDisplay,
  formatJalaliKey,
  getJalaliMonthMeta,
  getTodayJalali,
  JALALI_MONTH_NAMES,
  JALALI_WEEKDAYS,
  stepJalaliMonth,
} from '../../utils/jalali';
import { canEditCalendarEvent, getAllowedCalendarScopes } from '../../utils/permissions';
import { toPersianDigits } from '../../utils/persian';
import { calendarEventSchema, type CalendarEventInput } from '../../utils/schemas';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';

interface JalaliCalendarWidgetProps {
  events: CalendarEvent[];
  companies: Company[];
  activeCompanyId: CompanyId | 'all';
  currentUserId: string;
  userCompanyIds: string[];
  activeRole: UserRole;
  openCreateSignal: number;
  onNotify: (message: string) => void;
}

const CATEGORIES: CalendarEventCategory[] = [
  'جلسه',
  'کنگره و رویداد',
  'ممیزی و کیفیت',
  'شخصی',
  'مناسبت',
];

const CATEGORY_DOT: Record<CalendarEventCategory, string> = {
  جلسه: 'bg-blue-700',
  'کنگره و رویداد': 'bg-indigo-600',
  'ممیزی و کیفیت': 'bg-emerald-600',
  شخصی: 'bg-slate-600',
  مناسبت: 'bg-amber-500',
};

const CATEGORY_BADGE_TONE: Record<
  CalendarEventCategory,
  'blue' | 'ice' | 'sage' | 'slate' | 'amber'
> = {
  جلسه: 'blue',
  'کنگره و رویداد': 'ice',
  'ممیزی و کیفیت': 'sage',
  شخصی: 'slate',
  مناسبت: 'amber',
};

const SCOPE_LABELS: Record<CalendarEventScope, string> = {
  holding: 'سراسری هلدینگ',
  company: 'شرکتی',
  department: 'دپارتمانی / تیمی',
  personal: 'شخصی',
};

export function JalaliCalendarWidget({
  events,
  companies,
  activeCompanyId,
  currentUserId,
  userCompanyIds,
  activeRole,
  openCreateSignal,
  onNotify,
}: JalaliCalendarWidgetProps) {
  const today = useMemo(() => getTodayJalali(), []);
  const todayKey = useMemo(() => formatJalaliKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month);
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);
  const [categoryFilter, setCategoryFilter] = useState<CalendarEventCategory | 'all'>('all');

  const [expandOpen, setExpandOpen] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] = useState<CalendarEvent | null>(null);
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const allowedScopes = useMemo(() => getAllowedCalendarScopes(activeRole), [activeRole]);

  const [form, setForm] = useState<CalendarEventInput>({
    title: '',
    dateJalali: todayKey,
    timeLabel: '10:00',
    location: 'سالن جلسات مرکزی',
    description: '',
    category: 'جلسه',
    scope: allowedScopes[0] ?? 'personal',
    companyId: activeCompanyId === 'all' ? 'group' : activeCompanyId,
    departmentName: '',
  });

  const openCreateModal = (dateKey: string) => {
    const defaultScope = allowedScopes.includes('personal') ? 'personal' : allowedScopes[0];
    setEditingId(null);
    setForm({
      title: '',
      dateJalali: dateKey,
      timeLabel: '10:00',
      location: defaultScope === 'personal' ? 'میز کار شخصی' : 'سالن جلسات مرکزی',
      description: '',
      category: defaultScope === 'personal' ? 'شخصی' : 'جلسه',
      scope: defaultScope,
      companyId: activeCompanyId === 'all' ? 'group' : activeCompanyId,
      departmentName: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  // Trigger create modal externally from Dashboard quick actions pill
  useEffect(() => {
    if (openCreateSignal > 0) {
      openCreateModal(selectedDayKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const visibleEvents = useMemo(
    () =>
      calendarService.getVisibleEvents(
        events,
        currentUserId,
        activeRole,
        activeCompanyId,
        userCompanyIds,
      ),
    [events, currentUserId, activeRole, activeCompanyId, userCompanyIds],
  );

  const filteredEvents = useMemo(
    () =>
      categoryFilter === 'all'
        ? visibleEvents
        : visibleEvents.filter((e) => e.category === categoryFilter),
    [visibleEvents, categoryFilter],
  );

  const { daysInMonth, firstWeekdaySatIndex } = useMemo(
    () => getJalaliMonthMeta(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}-`;
  const monthEvents = useMemo(
    () =>
      filteredEvents
        .filter((e) => e.dateJalali.startsWith(monthPrefix))
        .sort(
          (a, b) =>
            a.dateJalali.localeCompare(b.dateJalali) || a.timeLabel.localeCompare(b.timeLabel),
        ),
    [filteredEvents, monthPrefix],
  );

  const dayEventsMap = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    filteredEvents.forEach((evt) => {
      const arr = map.get(evt.dateJalali) ?? [];
      arr.push(evt);
      map.set(evt.dateJalali, arr);
    });
    return map;
  }, [filteredEvents]);

  const selectedDayEvents = (dayEventsMap.get(selectedDayKey) ?? []).sort((a, b) =>
    a.timeLabel.localeCompare(b.timeLabel),
  );

  const handleStepMonth = (delta: number) => {
    const next = stepJalaliMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const openEditModal = (evt: CalendarEvent) => {
    setDetailEvent(null);
    setEditingId(evt.id);
    setForm({
      title: evt.title,
      dateJalali: evt.dateJalali,
      timeLabel: evt.timeLabel,
      location: evt.location,
      description: evt.description,
      category: evt.category,
      scope: evt.scope,
      companyId: evt.companyId,
      departmentName: evt.departmentName ?? '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = calendarEventSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'اطلاعات برنامه نامعتبر است');
      return;
    }
    try {
      if (editingId) {
        calendarService.updateEvent(editingId, parsed.data, currentUserId, activeRole);
        onNotify('برنامه در تقویم به‌روزرسانی شد.');
      } else {
        calendarService.addEvent(parsed.data, currentUserId, activeRole);
        setSelectedDayKey(parsed.data.dateJalali);
        onNotify('برنامه جدید به تقویم اضافه شد.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی برنامه');
    }
  };

  const handleDelete = (evt: CalendarEvent) => {
    setDeleteEventTarget(evt);
  };

  const confirmDeleteEvent = () => {
    if (!deleteEventTarget) return;
    try {
      calendarService.deleteEvent(deleteEventTarget.id, currentUserId, activeRole);
      setDetailEvent(null);
      onNotify('برنامه از تقویم حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'امکان حذف برنامه وجود ندارد.');
    }
    setDeleteEventTarget(null);
  };

  const companyLabel = (id: CompanyId | 'group') => {
    if (id === 'group') return 'هلدینگ اوین';
    return companies.find((c) => c.id === id)?.nameFa ?? id;
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
            <CalendarIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <h3 className="truncate text-sm font-bold text-slate-900">
              {JALALI_MONTH_NAMES[viewMonth - 1]} {toPersianDigits(viewYear)}
            </h3>
            <p className="text-[10px] text-slate-500">تقویم تعاملی شمسی</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => handleStepMonth(-1)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="ماه قبل"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleStepMonth(1)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="ماه بعد"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setExpandOpen(true)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-900"
            title="نمای کامل ماهانه"
          >
            <Maximize2 className="h-3 w-3" />
            <span className="hidden sm:inline">بزرگ‌نمایی</span>
          </button>
        </div>
      </div>

      {/* Category filter chips */}
      <div className="mb-2.5 flex gap-1 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
            categoryFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          همه
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
              categoryFilter === cat
                ? 'bg-blue-900 text-white'
                : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:bg-sky-50'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT[cat]}`} />
            {cat}
          </button>
        ))}
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
        {JALALI_WEEKDAYS.map((d, idx) => (
          <div key={d} className={`py-1 ${idx === 6 ? 'text-rose-500' : ''}`}>
            {d}
          </div>
        ))}
      </div>

      {/* Jalali Days Grid */}
      <div className="mt-0.5 grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {Array.from({ length: firstWeekdaySatIndex }).map((_, idx) => (
          <div key={`pad-${idx}`} className="h-9" />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const dayKey = formatJalaliKey({ year: viewYear, month: viewMonth, day });
          const isToday = dayKey === todayKey;
          const isSelected = dayKey === selectedDayKey;
          const colIndex = (firstWeekdaySatIndex + day - 1) % 7;
          const isFriday = colIndex === 6;
          const dayEvts = dayEventsMap.get(dayKey) ?? [];
          const uniqueCats = Array.from(new Set(dayEvts.map((e) => e.category))).slice(0, 3);

          return (
            <button
              key={dayKey}
              type="button"
              onClick={() => setSelectedDayKey(dayKey)}
              className={`relative flex h-9 flex-col items-center justify-center rounded-xl font-medium transition-all duration-150 ${
                isSelected
                  ? 'bg-slate-900 font-bold text-white shadow-sm ring-2 ring-sky-400/50'
                  : isToday
                    ? 'bg-sky-100 font-bold text-blue-950 ring-1 ring-blue-900/30'
                    : isFriday
                      ? 'text-rose-600 hover:bg-rose-50'
                      : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{toPersianDigits(day)}</span>
              {uniqueCats.length > 0 && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  {uniqueCats.map((cat) => (
                    <span
                      key={cat}
                      className={`h-1 w-1 rounded-full ${isSelected ? 'bg-amber-300' : CATEGORY_DOT[cat]}`}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Agenda */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700">
            برنامه‌های {formatJalaliDisplay(selectedDayKey)}
          </span>
          <button
            type="button"
            onClick={() => openCreateModal(selectedDayKey)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-blue-900"
          >
            <Plus className="h-3 w-3" />
            افزودن برنامه
          </button>
        </div>

        {selectedDayEvents.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-400">
            برنامه‌ای برای این روز ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-1.5">
            {selectedDayEvents.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => setDetailEvent(evt)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-right transition hover:border-sky-200 hover:bg-sky-50/60"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${CATEGORY_DOT[evt.category]}`} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">{evt.title}</div>
                    <div className="text-[10px] text-slate-500 tabular-nums">
                      {toPersianDigits(evt.timeLabel)} • {SCOPE_LABELS[evt.scope]}
                    </div>
                  </div>
                </div>
                <Badge tone={CATEGORY_BADGE_TONE[evt.category]}>{evt.category}</Badge>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Event Detail Modal */}
      <Modal
        isOpen={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title={detailEvent?.title ?? ''}
        subtitle={detailEvent ? formatJalaliDisplay(detailEvent.dateJalali) : undefined}
      >
        {detailEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={CATEGORY_BADGE_TONE[detailEvent.category]}>{detailEvent.category}</Badge>
              <Badge tone="ice">{SCOPE_LABELS[detailEvent.scope]}</Badge>
              <Badge tone="slate">{companyLabel(detailEvent.companyId)}</Badge>
            </div>

            <div className="grid gap-2 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-700 sm:grid-cols-2">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="h-4 w-4 text-blue-900" />
                ساعت: {toPersianDigits(detailEvent.timeLabel)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-700" />
                {detailEvent.location}
              </span>
            </div>

            {detailEvent.description && (
              <p className="text-xs leading-6 text-slate-600">{detailEvent.description}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              {canEditCalendarEvent(
                activeRole,
                currentUserId,
                detailEvent.scope,
                detailEvent.createdByUserId,
              ) ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(detailEvent)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(detailEvent)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">
                  این برنامه فقط برای مشاهده در سطح نقش فعلی شماست.
                </span>
              )}
              <button
                type="button"
                onClick={() => setDetailEvent(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                بستن
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Expand Monthly Agenda Modal */}
      <Modal
        isOpen={expandOpen}
        onClose={() => setExpandOpen(false)}
        title={`برنامه کامل ${JALALI_MONTH_NAMES[viewMonth - 1]} ${toPersianDigits(viewYear)}`}
        subtitle="مرور همه جلسات، ممیزی‌ها و مناسبت‌های مجاز برای نقش فعلی"
        maxWidthClass="max-w-3xl"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Badge tone="ice" className="tabular-nums">
            {toPersianDigits(monthEvents.length)} برنامه در این ماه
          </Badge>
          <button
            type="button"
            onClick={() => {
              setExpandOpen(false);
              openCreateModal(selectedDayKey);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
          >
            <Plus className="h-3.5 w-3.5" />
            برنامه جدید
          </button>
        </div>

        {monthEvents.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 py-10 text-center text-xs text-slate-400">
            برنامه‌ای با فیلتر فعلی در این ماه ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-2.5">
            {monthEvents.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => {
                  setExpandOpen(false);
                  setDetailEvent(evt);
                }}
                className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-right transition hover:border-sky-200 hover:bg-sky-50/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-900 text-white tabular-nums">
                    <span className="text-sm font-bold leading-none">
                      {toPersianDigits(Number(evt.dateJalali.split('-')[2]))}
                    </span>
                    <span className="text-[9px] text-sky-200">
                      {JALALI_MONTH_NAMES[viewMonth - 1]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">{evt.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      {toPersianDigits(evt.timeLabel)} • {evt.location} •{' '}
                      {companyLabel(evt.companyId)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={CATEGORY_BADGE_TONE[evt.category]}>{evt.category}</Badge>
                  <Badge tone="slate">{SCOPE_LABELS[evt.scope]}</Badge>
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal>

      {/* Create / Edit Event Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'ویرایش برنامه تقویم' : 'ثبت برنامه / جلسه جدید'}
        subtitle="اعتبارسنجی خودکار و ذخیره در تقویم سازمانی"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان برنامه</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="مثلاً جلسه بررسی سبد قلبی-عروقی"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تاریخ شمسی (YYYY-MM-DD)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.dateJalali}
                onChange={(e) => setForm({ ...form, dateJalali: e.target.value })}
                placeholder="1405-10-01"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ساعت</label>
              <input
                type="text"
                dir="ltr"
                value={form.timeLabel}
                onChange={(e) => setForm({ ...form, timeLabel: e.target.value })}
                placeholder="10:30"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">دسته‌بندی</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as CalendarEventCategory })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">سطح دسترسی</label>
              <select
                value={form.scope}
                onChange={(e) => setForm({ ...form, scope: e.target.value as CalendarEventScope })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {allowedScopes.map((sc) => (
                  <option key={sc} value={sc}>
                    {SCOPE_LABELS[sc]}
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
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                <option value="group">هلدینگ (همه شرکت‌ها)</option>
                {companies.map((c) => (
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
            <label className="mb-1 block text-xs font-semibold text-slate-700">توضیحات</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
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
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              {editingId ? 'ذخیره تغییرات' : 'ثبت در تقویم'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteEventTarget)}
        title="حذف برنامه از تقویم"
        message={`آیا از حذف «${deleteEventTarget?.title ?? ''}» مطمئن هستید؟`}
        confirmLabel="حذف برنامه"
        onCancel={() => setDeleteEventTarget(null)}
        onConfirm={confirmDeleteEvent}
      />
    </section>
  );
}
