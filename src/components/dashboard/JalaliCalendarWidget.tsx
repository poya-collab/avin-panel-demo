import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  MapPin,
  Maximize2,
  Plus,
  Repeat,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  CalendarEvent,
  CalendarEventCategory,
  CalendarEventScope,
  CalendarRecurrence,
  CalendarReminder,
  Company,
  CompanyId,
  Employee,
  UserRole,
} from '../../types';
import { calendarService } from '../../services/calendarService';
import {
  dateToJalali,
  formatGregorianDisplayFromJalaliKey,
  formatJalaliDisplay,
  formatJalaliKey,
  getGregorianMonthMeta,
  getJalaliMonthMeta,
  getTodayGregorian,
  getTodayJalali,
  getWeekKeys,
  GREGORIAN_MONTH_NAMES,
  GREGORIAN_WEEKDAYS,
  isoDateToJalaliKey,
  JALALI_MONTH_NAMES,
  JALALI_WEEKDAYS,
  jalaliKeyToDate,
  jalaliKeyToIsoDate,
  stepGregorianMonth,
  stepJalaliMonth,
} from '../../utils/jalali';
import {
  canEditCalendarEvent,
  getAllowedCalendarScopes,
  type PermissionOverrides,
} from '../../utils/permissions';
import { toPersianDigits } from '../../utils/persian';
import { calendarEventSchema, type CalendarEventInput } from '../../utils/schemas';
import { isSafeExternalUrl } from '../../utils/videoEmbed';
import { Tooltip } from '../common/Tooltip';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';

interface JalaliCalendarWidgetProps {
  events: CalendarEvent[];
  companies: Company[];
  employees: Employee[];
  activeCompanyId: CompanyId | 'all';
  currentUserId: string;
  userCompanyIds: string[];
  userDepartmentNames: string[];
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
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
  department: 'واحدی / تیمی',
  personal: 'شخصی',
};

const RECURRENCE_LABELS: Record<CalendarRecurrence, string> = {
  none: 'بدون تکرار',
  daily: 'روزانه',
  weekly: 'هفتگی',
  monthly: 'ماهانه',
};

const REMINDER_LABELS: Record<CalendarReminder, string> = {
  none: 'ندارد',
  '15m': '۱۵ دقیقه قبل',
  '1h': '۱ ساعت قبل',
  '1d': '۱ روز قبل',
};

export function JalaliCalendarWidget({
  events,
  companies,
  employees,
  activeCompanyId,
  currentUserId,
  userCompanyIds,
  userDepartmentNames,
  activeRole,
  permissionOverrides,
  openCreateSignal,
  onNotify,
}: JalaliCalendarWidgetProps) {
  const todayJ = useMemo(() => getTodayJalali(), []);
  const todayJKey = useMemo(() => formatJalaliKey(todayJ), [todayJ]);
  const todayG = useMemo(() => getTodayGregorian(), []);

  const [calendarMode, setCalendarMode] = useState<'jalali' | 'gregorian'>('jalali');
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');

  const [jYear, setJYear] = useState(todayJ.year);
  const [jMonth, setJMonth] = useState(todayJ.month);
  const [gYear, setGYear] = useState(todayG.year);
  const [gMonth, setGMonth] = useState(todayG.month);

  const [selectedDayKey, setSelectedDayKey] = useState(todayJKey);
  const [categoryFilter, setCategoryFilter] = useState<CalendarEventCategory | 'all'>('all');

  const [expandOpen, setExpandOpen] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] = useState<CalendarEvent | null>(null);
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const allowedScopes = useMemo(
    () => getAllowedCalendarScopes(activeRole, permissionOverrides),
    [activeRole, permissionOverrides],
  );

  const [form, setForm] = useState<CalendarEventInput>({
    title: '',
    dateJalali: todayJKey,
    timeLabel: '10:00',
    location: 'سالن جلسات مرکزی',
    description: '',
    category: 'جلسه',
    scope: allowedScopes[0] ?? 'personal',
    companyId: activeCompanyId === 'all' ? 'group' : activeCompanyId,
    departmentName: '',
    recurrence: 'none',
    reminder: '15m',
    invitedEmployeeIds: [],
    onlineMeetingUrl: '',
    isInterview: false,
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
      recurrence: 'none',
      reminder: '15m',
      invitedEmployeeIds: [],
      onlineMeetingUrl: '',
      isInterview: false,
    });
    setFormError('');
    setFormOpen(true);
  };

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
        userDepartmentNames,
      ),
    [events, currentUserId, activeRole, activeCompanyId, userCompanyIds, userDepartmentNames],
  );

  const filteredEvents = useMemo(
    () =>
      categoryFilter === 'all'
        ? visibleEvents
        : visibleEvents.filter((e) => e.category === categoryFilter),
    [visibleEvents, categoryFilter],
  );

  const baseEventById = useMemo(
    () => new Map(visibleEvents.map((e) => [e.id, e])),
    [visibleEvents],
  );

  const expandedEvents = useMemo(() => {
    const startKey =
      calendarMode === 'jalali'
        ? formatJalaliKey({ year: jYear, month: jMonth, day: 1 })
        : formatJalaliKey(dateToJalali(new Date(Date.UTC(gYear, gMonth - 1, 1, 12, 0, 0))));
    const endKey =
      calendarMode === 'jalali'
        ? formatJalaliKey({
            year: jYear,
            month: jMonth,
            day: getJalaliMonthMeta(jYear, jMonth).daysInMonth,
          })
        : formatJalaliKey(
            dateToJalali(
              new Date(
                Date.UTC(gYear, gMonth - 1, getGregorianMonthMeta(gYear, gMonth).daysInMonth, 12),
              ),
            ),
          );

    const anchorDate = jalaliKeyToDate(selectedDayKey) ?? new Date();
    const weekStart = formatJalaliKey(
      dateToJalali(new Date(anchorDate.getTime() - 7 * 86_400_000)),
    );
    const weekEnd = formatJalaliKey(dateToJalali(new Date(anchorDate.getTime() + 7 * 86_400_000)));
    const rangeStartStr = weekStart < startKey ? weekStart : startKey;
    const rangeEndStr = weekEnd > endKey ? weekEnd : endKey;
    const rangeStartDate = jalaliKeyToDate(rangeStartStr);
    const rangeEndDate = jalaliKeyToDate(rangeEndStr);
    if (!rangeStartDate || !rangeEndDate) return filteredEvents;

    const results: CalendarEvent[] = [];
    for (const evt of filteredEvents) {
      results.push(evt);
      const rec = evt.recurrence ?? 'none';
      if (rec === 'none') continue;

      const baseDate = jalaliKeyToDate(evt.dateJalali);
      if (!baseDate) continue;

      if (rec === 'daily' || rec === 'weekly') {
        const stepDays = rec === 'daily' ? 1 : 7;
        let cursor = new Date(baseDate.getTime() + stepDays * 86_400_000);
        let guard = 0;
        while (cursor.getTime() <= rangeEndDate.getTime() && guard < 90) {
          guard += 1;
          if (cursor.getTime() >= rangeStartDate.getTime()) {
            const occKey = formatJalaliKey(dateToJalali(cursor));
            results.push({ ...evt, id: `${evt.id}__${occKey}`, dateJalali: occKey });
          }
          cursor = new Date(cursor.getTime() + stepDays * 86_400_000);
        }
      } else if (rec === 'monthly') {
        const [baseY, baseM, baseD] = evt.dateJalali.split('-').map(Number);
        if (!baseY || !baseM || !baseD) continue;
        let cursorYM = { year: baseY, month: baseM };
        for (let i = 1; i <= 12; i++) {
          cursorYM = stepJalaliMonth(cursorYM.year, cursorYM.month, 1);
          const { daysInMonth } = getJalaliMonthMeta(cursorYM.year, cursorYM.month);
          const occKey = formatJalaliKey({
            year: cursorYM.year,
            month: cursorYM.month,
            day: Math.min(baseD, daysInMonth),
          });
          const occDate = jalaliKeyToDate(occKey);
          if (!occDate) continue;
          if (occDate.getTime() > rangeEndDate.getTime()) break;
          if (occDate.getTime() >= rangeStartDate.getTime()) {
            results.push({ ...evt, id: `${evt.id}__${occKey}`, dateJalali: occKey });
          }
        }
      }
    }

    // Dynamically project active employees' Jalali birthdays onto visible year(s)
    if (categoryFilter === 'all' || categoryFilter === 'مناسبت') {
      const years = new Set<number>([
        jYear,
        Number(rangeStartStr.slice(0, 4)) || jYear,
        Number(rangeEndStr.slice(0, 4)) || jYear,
      ]);
      const existingBirthdayKeys = new Set(
        results.filter((e) => e.category === 'مناسبت').map((e) => `${e.dateJalali}|${e.title}`),
      );
      for (const emp of employees) {
        if (!emp.birthMonthDay) continue;
        const match = /^(\d{1,2})[-/](\d{1,2})$/.exec(emp.birthMonthDay.trim());
        if (!match) continue;
        const mm = Number(match[1]);
        const dd = Number(match[2]);
        if (mm < 1 || mm > 12 || dd < 1 || dd > 31) continue;

        const primaryCompany = emp.memberships.find((m) => m.isPrimary)?.companyId ?? 'group';
        if (
          activeCompanyId !== 'all' &&
          primaryCompany !== 'group' &&
          primaryCompany !== activeCompanyId &&
          !emp.memberships.some((m) => m.companyId === activeCompanyId)
        ) {
          continue;
        }

        for (const yr of years) {
          const { daysInMonth } = getJalaliMonthMeta(yr, mm);
          const occKey = formatJalaliKey({ year: yr, month: mm, day: Math.min(dd, daysInMonth) });
          const occDate = jalaliKeyToDate(occKey);
          if (!occDate) continue;
          if (
            occDate.getTime() < rangeStartDate.getTime() ||
            occDate.getTime() > rangeEndDate.getTime()
          ) {
            continue;
          }
          const title = `تولد ${emp.fullName}`;
          const dup = Array.from(existingBirthdayKeys).some(
            (k) => k.startsWith(`${occKey}|`) && k.includes(emp.fullName),
          );
          if (dup) continue;
          results.push({
            id: `bday__${emp.id}__${occKey}`,
            title,
            dateJalali: occKey,
            timeLabel: '09:00',
            location: 'ستاد گروه اوین',
            description: `یادآور خودکار تولد ${emp.fullName} (${emp.primaryTitle}) بر اساس اطلاعات پرسنلی.`,
            category: 'مناسبت',
            scope: 'holding',
            companyId: primaryCompany,
            createdByUserId: 'system-birthday',
          });
        }
      }
    }

    return results;
  }, [
    filteredEvents,
    calendarMode,
    jYear,
    jMonth,
    gYear,
    gMonth,
    selectedDayKey,
    employees,
    categoryFilter,
    activeCompanyId,
  ]);

  const dayEventsMap = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    expandedEvents.forEach((evt) => {
      const arr = map.get(evt.dateJalali) ?? [];
      arr.push(evt);
      map.set(evt.dateJalali, arr);
    });
    return map;
  }, [expandedEvents]);

  const jMeta = useMemo(() => getJalaliMonthMeta(jYear, jMonth), [jYear, jMonth]);
  const gMeta = useMemo(() => getGregorianMonthMeta(gYear, gMonth), [gYear, gMonth]);

  const monthTitle =
    calendarMode === 'jalali'
      ? `${JALALI_MONTH_NAMES[jMonth - 1]} ${toPersianDigits(jYear)}`
      : `${GREGORIAN_MONTH_NAMES[gMonth - 1]} ${gYear}`;

  const monthEvents = useMemo(() => {
    if (calendarMode === 'jalali') {
      const prefix = `${jYear}-${String(jMonth).padStart(2, '0')}-`;
      return expandedEvents
        .filter((e) => e.dateJalali.startsWith(prefix))
        .sort(
          (a, b) =>
            a.dateJalali.localeCompare(b.dateJalali) || a.timeLabel.localeCompare(b.timeLabel),
        );
    }
    return expandedEvents
      .filter((e) => {
        const d = jalaliKeyToDate(e.dateJalali);
        return d && d.getUTCFullYear() === gYear && d.getUTCMonth() + 1 === gMonth;
      })
      .sort(
        (a, b) =>
          a.dateJalali.localeCompare(b.dateJalali) || a.timeLabel.localeCompare(b.timeLabel),
      );
  }, [calendarMode, expandedEvents, jYear, jMonth, gYear, gMonth]);

  const selectedDayEvents = (dayEventsMap.get(selectedDayKey) ?? []).sort((a, b) =>
    a.timeLabel.localeCompare(b.timeLabel),
  );

  const weekKeys = useMemo(
    () => getWeekKeys(selectedDayKey, calendarMode),
    [selectedDayKey, calendarMode],
  );

  const handleStep = (delta: number) => {
    if (viewMode === 'week') {
      const anchor = jalaliKeyToDate(selectedDayKey) ?? new Date();
      const next = new Date(anchor.getTime() + delta * 7 * 86_400_000);
      setSelectedDayKey(formatJalaliKey(dateToJalali(next)));
      return;
    }
    if (calendarMode === 'jalali') {
      const next = stepJalaliMonth(jYear, jMonth, delta);
      setJYear(next.year);
      setJMonth(next.month);
    } else {
      const next = stepGregorianMonth(gYear, gMonth, delta);
      setGYear(next.year);
      setGMonth(next.month);
    }
  };

  const formatDateForMode = (jalaliKey: string) =>
    calendarMode === 'jalali'
      ? formatJalaliDisplay(jalaliKey)
      : formatGregorianDisplayFromJalaliKey(jalaliKey);

  const openEditModal = (evt: CalendarEvent) => {
    const baseId = evt.id.split('__')[0];
    const base = baseEventById.get(baseId) ?? evt;
    setDetailEvent(null);
    setEditingId(base.id);
    setForm({
      title: base.title,
      dateJalali: base.dateJalali,
      timeLabel: base.timeLabel,
      location: base.location,
      description: base.description,
      category: base.category,
      scope: base.scope,
      companyId: base.companyId,
      departmentName: base.departmentName ?? '',
      recurrence: base.recurrence ?? 'none',
      reminder: base.reminder ?? 'none',
      invitedEmployeeIds: base.invitedEmployeeIds ?? [],
      onlineMeetingUrl: base.onlineMeetingUrl ?? '',
      isInterview: base.isInterview ?? false,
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
        calendarService.updateEvent(
          editingId,
          parsed.data,
          currentUserId,
          activeRole,
          permissionOverrides,
        );
        onNotify('برنامه در تقویم به‌روزرسانی شد.');
      } else {
        calendarService.addEvent(parsed.data, currentUserId, activeRole, permissionOverrides);
        setSelectedDayKey(parsed.data.dateJalali);
        onNotify('برنامه جدید به تقویم اضافه شد.');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی برنامه');
    }
  };

  const confirmDeleteEvent = () => {
    if (!deleteEventTarget) return;
    const baseId = deleteEventTarget.id.split('__')[0];
    try {
      calendarService.deleteEvent(baseId, currentUserId, activeRole, permissionOverrides);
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

  const toggleInvited = (empId: string) => {
    setForm((prev) => {
      const current = prev.invitedEmployeeIds ?? [];
      return {
        ...prev,
        invitedEmployeeIds: current.includes(empId)
          ? current.filter((id) => id !== empId)
          : [...current, empId],
      };
    });
  };

  return (
    <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
            <CalendarIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">{monthTitle}</h3>
            <p className="text-[11px] text-slate-500">
              {calendarMode === 'jalali' ? 'تقویم رسمی شمسی' : 'تقویم میلادی'} • منطقه زمانی تهران
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Dual Jalali / Gregorian Switch */}
          <Tooltip text="تبدیل فوری تاریخ‌ها و نمای تقویم بین شمسی و میلادی" position="bottom">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setCalendarMode('jalali')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  calendarMode === 'jalali'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                شمسی
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode('gregorian')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  calendarMode === 'gregorian'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                میلادی
              </button>
            </div>
          </Tooltip>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="دوره قبل"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setJYear(todayJ.year);
                setJMonth(todayJ.month);
                setGYear(todayG.year);
                setGMonth(todayG.month);
                setSelectedDayKey(todayJKey);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-sky-50 hover:text-blue-900"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="دوره بعد"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpandOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-900"
            title="نمای کامل ماهانه"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">فهرست ماه</span>
          </button>
        </div>
      </div>

      {/* View Mode Switcher + Category Filter Chips */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
          {(
            [
              { id: 'month', label: 'ماهانه' },
              { id: 'week', label: 'هفتگی' },
              { id: 'agenda', label: 'دستورکار' },
            ] as const
          ).map((vm) => (
            <button
              key={vm.id}
              type="button"
              onClick={() => setViewMode(vm.id)}
              className={`rounded-lg px-2.5 py-1 transition ${
                viewMode === vm.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {vm.label}
            </button>
          ))}
        </div>

        <div className="flex max-w-full gap-1 overflow-x-auto pb-0.5">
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
      </div>

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {(calendarMode === 'jalali' ? JALALI_WEEKDAYS : GREGORIAN_WEEKDAYS).map((d, idx) => (
              <div
                key={d}
                className={`py-1 ${
                  (calendarMode === 'jalali' && idx === 6) ||
                  (calendarMode === 'gregorian' && idx === 6)
                    ? 'text-rose-500'
                    : ''
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          <div className="mt-0.5 grid grid-cols-7 gap-1 text-center text-xs">
            {calendarMode === 'jalali'
              ? [
                  ...Array.from({ length: jMeta.firstWeekdaySatIndex }).map((_, idx) => (
                    <div key={`jpad-${idx}`} className="h-10 sm:h-11" />
                  )),
                  ...Array.from({ length: jMeta.daysInMonth }, (_, i) => i + 1).map((day) => {
                    const dayKey = formatJalaliKey({ year: jYear, month: jMonth, day });
                    const isToday = dayKey === todayJKey;
                    const isSelected = dayKey === selectedDayKey;
                    const isFriday = (jMeta.firstWeekdaySatIndex + day - 1) % 7 === 6;
                    const dayEvts = dayEventsMap.get(dayKey) ?? [];
                    const uniqueCats = Array.from(new Set(dayEvts.map((e) => e.category))).slice(
                      0,
                      3,
                    );
                    return (
                      <button
                        key={dayKey}
                        type="button"
                        onClick={() => setSelectedDayKey(dayKey)}
                        className={`relative flex h-10 flex-col items-center justify-center rounded-xl font-medium transition sm:h-11 ${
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
                  }),
                ]
              : [
                  ...Array.from({ length: gMeta.firstWeekdayMonIndex }).map((_, idx) => (
                    <div key={`gpad-${idx}`} className="h-10 sm:h-11" />
                  )),
                  ...Array.from({ length: gMeta.daysInMonth }, (_, i) => i + 1).map((day) => {
                    const gregDate = new Date(Date.UTC(gYear, gMonth - 1, day, 12, 0, 0));
                    const dayKey = formatJalaliKey(dateToJalali(gregDate));
                    const isToday = dayKey === todayJKey;
                    const isSelected = dayKey === selectedDayKey;
                    const isSunday = (gMeta.firstWeekdayMonIndex + day - 1) % 7 === 6;
                    const dayEvts = dayEventsMap.get(dayKey) ?? [];
                    const uniqueCats = Array.from(new Set(dayEvts.map((e) => e.category))).slice(
                      0,
                      3,
                    );
                    return (
                      <button
                        key={dayKey}
                        type="button"
                        onClick={() => setSelectedDayKey(dayKey)}
                        className={`relative flex h-10 flex-col items-center justify-center rounded-xl font-medium transition sm:h-11 ${
                          isSelected
                            ? 'bg-slate-900 font-bold text-white shadow-sm ring-2 ring-sky-400/50'
                            : isToday
                              ? 'bg-sky-100 font-bold text-blue-950 ring-1 ring-blue-900/30'
                              : isSunday
                                ? 'text-rose-600 hover:bg-rose-50'
                                : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{day}</span>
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
                  }),
                ]}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {weekKeys.map((wk, idx) => {
            const evts = (dayEventsMap.get(wk) ?? []).sort((a, b) =>
              a.timeLabel.localeCompare(b.timeLabel),
            );
            const active = wk === selectedDayKey;
            const isToday = wk === todayJKey;
            const weekday =
              calendarMode === 'jalali' ? JALALI_WEEKDAYS[idx] : GREGORIAN_WEEKDAYS[idx];
            return (
              <div
                key={wk}
                onClick={() => setSelectedDayKey(wk)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDayKey(wk);
                  }
                }}
                className={`min-h-[84px] cursor-pointer rounded-2xl border p-2.5 text-right transition ${
                  active
                    ? 'border-blue-900 bg-sky-50/70'
                    : isToday
                      ? 'border-sky-300 bg-sky-50/30'
                      : 'border-slate-100 bg-slate-50/60 hover:border-slate-200'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between text-[10px]">
                  <span className="font-bold text-slate-600">{weekday}</span>
                  <span className="font-semibold text-slate-900">
                    {calendarMode === 'jalali'
                      ? toPersianDigits(Number(wk.split('-')[2]))
                      : jalaliKeyToDate(wk)?.getUTCDate()}
                  </span>
                </div>
                <div className="space-y-1">
                  {evts.slice(0, 3).map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailEvent(evt);
                      }}
                      className="block w-full truncate rounded-lg bg-white px-1.5 py-1 text-right text-[10px] font-semibold text-slate-800 ring-1 ring-slate-200/80 hover:bg-sky-50"
                    >
                      {evt.title}
                    </button>
                  ))}
                  {evts.length === 0 && <span className="block text-[10px] text-slate-300">—</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AGENDA VIEW */}
      {viewMode === 'agenda' && (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {monthEvents.length === 0 ? (
            <p className="rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-400">
              برنامه‌ای در این ماه با فیلتر انتخاب‌شده یافت نشد.
            </p>
          ) : (
            monthEvents.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => setDetailEvent(evt)}
                className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-right transition hover:border-sky-200 hover:bg-sky-50/50"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900">{evt.title}</div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    {formatDateForMode(evt.dateJalali)} • {toPersianDigits(evt.timeLabel)} •{' '}
                    {evt.location}
                  </div>
                </div>
                <Badge tone={CATEGORY_BADGE_TONE[evt.category]}>{evt.category}</Badge>
              </button>
            ))
          )}
        </div>
      )}

      {/* Selected Day Agenda (shown beneath month/week grid) */}
      {viewMode !== 'agenda' && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              برنامه‌های {formatDateForMode(selectedDayKey)}
            </span>
            <button
              type="button"
              onClick={() => openCreateModal(selectedDayKey)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-900"
            >
              <Plus className="h-3.5 w-3.5" />
              افزودن برنامه
            </button>
          </div>

          {selectedDayEvents.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-400">
              برنامه‌ای برای این روز ثبت نشده است.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {selectedDayEvents.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setDetailEvent(evt)}
                  className="flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-right transition hover:border-sky-200 hover:bg-sky-50/60"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${CATEGORY_DOT[evt.category]}`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900">{evt.title}</div>
                      <div className="text-[10px] text-slate-500">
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
      )}

      {/* Event Detail Modal */}
      <Modal
        isOpen={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title={detailEvent?.title ?? ''}
        subtitle={detailEvent ? formatDateForMode(detailEvent.dateJalali) : undefined}
        maxWidthClass="max-w-3xl"
      >
        {detailEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={CATEGORY_BADGE_TONE[detailEvent.category]}>{detailEvent.category}</Badge>
              <Badge tone="ice">{SCOPE_LABELS[detailEvent.scope]}</Badge>
              <Badge tone="slate">{companyLabel(detailEvent.companyId)}</Badge>
              {detailEvent.recurrence && detailEvent.recurrence !== 'none' && (
                <Badge tone="amber">
                  <Repeat className="h-3 w-3" />
                  {RECURRENCE_LABELS[detailEvent.recurrence]}
                </Badge>
              )}
              {detailEvent.reminder && detailEvent.reminder !== 'none' && (
                <Badge tone="slate">
                  <Bell className="h-3 w-3" />
                  یادآور: {REMINDER_LABELS[detailEvent.reminder]}
                </Badge>
              )}
            </div>

            <div className="grid gap-2 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-700 sm:grid-cols-2">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-blue-900" />
                ساعت: {toPersianDigits(detailEvent.timeLabel)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-700" />
                {detailEvent.location}
              </span>
            </div>

            {detailEvent.onlineMeetingUrl && isSafeExternalUrl(detailEvent.onlineMeetingUrl) && (
              <a
                href={detailEvent.onlineMeetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-bold text-blue-900 ring-1 ring-sky-200 hover:bg-sky-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                ورود به جلسه آنلاین
              </a>
            )}

            {detailEvent.invitedEmployeeIds && detailEvent.invitedEmployeeIds.length > 0 && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <div className="mb-1.5 flex items-center gap-1.5 font-bold text-slate-800">
                  <Users className="h-3.5 w-3.5 text-blue-900" />
                  دعوت‌شدگان
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detailEvent.invitedEmployeeIds.map((uid) => (
                    <Badge key={uid} tone="ice">
                      {employees.find((e) => e.id === uid)?.fullName ?? uid}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {detailEvent.description && (
              <p className="text-xs leading-6 text-slate-600">{detailEvent.description}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              {!detailEvent.id.startsWith('bday__') &&
              canEditCalendarEvent(
                activeRole,
                currentUserId,
                detailEvent.scope,
                detailEvent.createdByUserId,
                permissionOverrides,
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
                    onClick={() => setDeleteEventTarget(detailEvent)}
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
        title={`برنامه کامل ${monthTitle}`}
        subtitle="مرور همه جلسات، ممیزی‌ها و مناسبت‌های مجاز برای نقش فعلی"
        maxWidthClass="max-w-3xl"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Badge tone="ice">{toPersianDigits(monthEvents.length)} برنامه در این ماه</Badge>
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
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900">{evt.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {formatDateForMode(evt.dateJalali)} • {toPersianDigits(evt.timeLabel)} •{' '}
                    {evt.location} • {companyLabel(evt.companyId)}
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
        subtitle="پشتیبانی از انتخابگر تاریخ، تکرار، یادآور و دعوت همکاران"
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="grid gap-3.5 md:grid-cols-2" noValidate>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان برنامه</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="مثلاً جلسه بررسی سبد قلبی-عروقی"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                انتخاب تاریخ
              </label>
              <input
                type="date"
                value={jalaliKeyToIsoDate(form.dateJalali)}
                onChange={(e) => {
                  const jKey = isoDateToJalaliKey(e.target.value);
                  if (jKey) setForm({ ...form, dateJalali: jKey });
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تاریخ شمسی ({formatJalaliDisplay(form.dateJalali)})
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.dateJalali}
                onChange={(e) => setForm({ ...form, dateJalali: e.target.value })}
                placeholder="1405-10-01"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ساعت</label>
              <input
                type="text"
                dir="ltr"
                value={form.timeLabel}
                onChange={(e) => setForm({ ...form, timeLabel: e.target.value })}
                placeholder="10:30"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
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
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3 md:col-span-2">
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

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تکرار رویداد
              </label>
              <select
                value={form.recurrence ?? 'none'}
                onChange={(e) =>
                  setForm({ ...form, recurrence: e.target.value as CalendarRecurrence })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {(Object.keys(RECURRENCE_LABELS) as CalendarRecurrence[]).map((r) => (
                  <option key={r} value={r}>
                    {RECURRENCE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">یادآور</label>
              <select
                value={form.reminder ?? 'none'}
                onChange={(e) => setForm({ ...form, reminder: e.target.value as CalendarReminder })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
              >
                {(Object.keys(REMINDER_LABELS) as CalendarReminder[]).map((r) => (
                  <option key={r} value={r}>
                    {REMINDER_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              لینک جلسه آنلاین (اختیاری)
            </label>
            <input
              type="url"
              dir="ltr"
              value={form.onlineMeetingUrl ?? ''}
              onChange={(e) => setForm({ ...form, onlineMeetingUrl: e.target.value })}
              placeholder="https://meet.example.com/..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              دعوت از همکاران
            </label>
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5">
              {employees.map((emp) => {
                const selected = (form.invitedEmployeeIds ?? []).includes(emp.id);
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => toggleInvited(emp.id)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                      selected
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-sky-50'
                    }`}
                  >
                    {emp.fullName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">توضیحات</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          {formError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800 md:col-span-2">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 md:col-span-2">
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
