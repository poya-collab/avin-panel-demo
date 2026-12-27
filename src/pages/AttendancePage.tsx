import { useEffect, useState, type FormEvent } from 'react';
import {
  AlarmClock,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Fingerprint,
  KeyRound,
  Plus,
  Settings2,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceRequest,
  AttendanceRequestStatus,
  AttendanceRequestType,
  AttendanceVendor,
  Employee,
  PortalDatabase,
  UserRole,
} from '../types';
import { attendanceService } from '../services/attendanceService';
import { formatJalaliKey, getTodayJalali } from '../utils/jalali';
import { canConfigureAttendance, canReviewAttendance } from '../utils/permissions';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import {
  attendanceIntegrationSchema,
  attendanceRequestSchema,
  type AttendanceRequestInput,
} from '../utils/schemas';
import { InfoTooltip, Tooltip } from '../components/common/Tooltip';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

interface AttendancePageProps {
  db: PortalDatabase;
  currentUser: Employee;
  activeRole: UserRole;
  onNotify: (msg: string) => void;
}

const REQUEST_TYPES: AttendanceRequestType[] = [
  'مرخصی روزانه',
  'مرخصی ساعتی',
  'مأموریت',
  'اصلاح تردد',
];

const VENDORS: AttendanceVendor[] = ['پگاه‌سیستم', 'علم و صنعت', 'چارگون', 'کسرا', 'سفارشی / API'];

const STATUS_META: Record<
  AttendanceRequestStatus,
  { label: string; tone: 'amber' | 'sage' | 'rose' }
> = {
  pending: { label: 'در انتظار تأیید', tone: 'amber' },
  approved: { label: 'تأییدشده', tone: 'sage' },
  rejected: { label: 'ردشده', tone: 'rose' },
};

export function AttendancePage({ db, currentUser, activeRole, onNotify }: AttendancePageProps) {
  const overrides = currentUser.permissionOverrides;
  const isCeoTitle = /مدیرعامل|مدیر عامل/.test(currentUser.primaryTitle);
  const isGlobalApprover = activeRole === 'admin' || activeRole === 'hr' || isCeoTitle;

  // Direct reports = employees whose managerId is currentUser OR who belong to a department headed by currentUser
  const headedDeptIds = new Set(
    db.departments.filter((d) => d.headEmployeeId === currentUser.id).map((d) => d.id),
  );
  const directReportIds = new Set(
    db.employees
      .filter(
        (e) =>
          e.id !== currentUser.id &&
          (e.managerId === currentUser.id ||
            e.memberships.some((m) => headedDeptIds.has(m.departmentId))),
      )
      .map((e) => e.id),
  );

  // Regular employees with no direct reports never see the approval inbox tab
  const canReview =
    isGlobalApprover ||
    (canReviewAttendance(activeRole, overrides) && directReportIds.size > 0) ||
    directReportIds.size > 0;
  const canConfig = canConfigureAttendance(activeRole, overrides);
  const todayKey = formatJalaliKey(getTodayJalali());

  // Resolve current user's direct approver (explicit managerId -> primary department head)
  const directApprover = (() => {
    if (currentUser.managerId && currentUser.managerId !== currentUser.id) {
      const explicit = db.employees.find((e) => e.id === currentUser.managerId);
      if (explicit) return explicit;
    }
    const primaryMembership =
      currentUser.memberships.find((m) => m.isPrimary) ?? currentUser.memberships[0];
    if (primaryMembership) {
      const dept = db.departments.find((d) => d.id === primaryMembership.departmentId);
      if (dept?.headEmployeeId && dept.headEmployeeId !== currentUser.id) {
        const head = db.employees.find((e) => e.id === dept.headEmployeeId);
        if (head) return head;
      }
    }
    return undefined;
  })();

  const [tab, setTab] = useState<'overview' | 'approvals' | 'integration'>('overview');
  const [statusFilter, setStatusFilter] = useState<AttendanceRequestStatus | 'all'>('all');
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRequest | null>(null);

  useEffect(() => {
    if (tab === 'approvals' && !canReview) {
      setTab('overview');
    } else if (tab === 'integration' && !canConfig) {
      setTab('overview');
    }
  }, [tab, canReview, canConfig]);

  const [reqForm, setReqForm] = useState<AttendanceRequestInput>({
    type: 'مرخصی روزانه',
    startDateJalali: todayKey,
    endDateJalali: todayKey,
    startTime: '08:30',
    endTime: '11:00',
    reason: '',
  });
  const [reqError, setReqError] = useState('');

  // Integration settings (sessionStorage-only for API key safety)
  const initialConfig = attendanceService.getIntegrationConfig();
  const [vendor, setVendor] = useState<AttendanceVendor>(initialConfig.vendor);
  const [webhookUrl, setWebhookUrl] = useState(initialConfig.webhookUrl);
  const [apiKey, setApiKey] = useState(initialConfig.apiKey);
  const [enabled, setEnabled] = useState(initialConfig.enabled);
  const [lastSyncedAt, setLastSyncedAt] = useState(initialConfig.lastSyncedAt);
  const [intError, setIntError] = useState('');

  const summary = db.attendanceSummaries.find((s) => s.employeeId === currentUser.id) ?? {
    employeeId: currentUser.id,
    workedHours: 160,
    expectedHours: 160,
    overtimeHours: 0,
    lateMinutes: 0,
    earlyLeaveMinutes: 0,
  };

  const myRequests = db.attendanceRequests.filter((r) => {
    if (r.employeeId !== currentUser.id) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  const scopedApprovalRequests = db.attendanceRequests.filter((r) =>
    isGlobalApprover ? true : directReportIds.has(r.employeeId),
  );
  const approvalQueue = scopedApprovalRequests.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter,
  );
  const pendingCount = scopedApprovalRequests.filter((r) => r.status === 'pending').length;

  // Visual analytics metrics
  const annualQuota = 26;
  const sickQuota = 14;
  const annualUsed = Math.max(0, annualQuota - currentUser.leaveBalanceDays);
  const sickUsed = Math.max(0, sickQuota - currentUser.sickLeaveBalanceDays);
  const annualUsedPct = Math.min(100, Math.round((annualUsed / annualQuota) * 100));
  const sickUsedPct = Math.min(100, Math.round((sickUsed / sickQuota) * 100));

  const maxHours = Math.max(
    1,
    summary.expectedHours,
    summary.workedHours,
    summary.overtimeHours + 100,
  );
  const expectedBarPct = Math.round((summary.expectedHours / maxHours) * 100);
  const workedBarPct = Math.round((summary.workedHours / maxHours) * 100);
  const overtimeBarPct = Math.max(
    8,
    Math.round((summary.overtimeHours / Math.max(1, summary.expectedHours)) * 100) * 4,
  );

  const totalWorkDays = 22;
  const lateDays = Math.min(
    totalWorkDays,
    Math.ceil((summary.lateMinutes + summary.earlyLeaveMinutes) / 20),
  );
  const onTimeDays = Math.max(0, totalWorkDays - lateDays);
  const disciplinePct = Math.round((onTimeDays / totalWorkDays) * 100);

  const needsTimeRange = reqForm.type === 'مرخصی ساعتی' || reqForm.type === 'اصلاح تردد';

  const handleCreateRequest = (e: FormEvent) => {
    e.preventDefault();
    const payload: AttendanceRequestInput = {
      ...reqForm,
      startTime: needsTimeRange ? reqForm.startTime : undefined,
      endTime: needsTimeRange ? reqForm.endTime : undefined,
    };
    const parsed = attendanceRequestSchema.safeParse(payload);
    if (!parsed.success) {
      setReqError(parsed.error.issues[0]?.message ?? 'اطلاعات درخواست نامعتبر است');
      return;
    }
    try {
      attendanceService.addRequest(parsed.data, currentUser);
      setReqForm({
        ...reqForm,
        reason: '',
      });
      setReqError('');
      onNotify(`درخواست «${parsed.data.type}» با موفقیت ثبت شد.`);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'خطا در ثبت درخواست');
    }
  };

  const handleReview = (req: AttendanceRequest, nextStatus: 'approved' | 'rejected') => {
    try {
      attendanceService.reviewRequest(
        req.id,
        nextStatus,
        currentUser.fullName,
        activeRole,
        currentUser.id,
        overrides,
      );
      onNotify(
        nextStatus === 'approved'
          ? `درخواست ${req.employeeName} تأیید شد.`
          : `درخواست ${req.employeeName} رد شد.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در بررسی درخواست');
    }
  };

  const handleSaveIntegration = (e: FormEvent) => {
    e.preventDefault();
    const parsed = attendanceIntegrationSchema.safeParse({
      vendor,
      webhookUrl,
      apiKey,
      enabled,
    });
    if (!parsed.success) {
      setIntError(parsed.error.issues[0]?.message ?? 'تنظیمات اتصال نامعتبر است');
      return;
    }
    try {
      const saved = attendanceService.saveIntegrationConfig(parsed.data, activeRole);
      setLastSyncedAt(saved.lastSyncedAt);
      setIntError('');
      onNotify('تنظیمات اتصال سامانه حضور و غیاب ذخیره و تست شد.');
    } catch (err) {
      setIntError(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات');
    }
  };

  const visibleList = tab === 'approvals' ? approvalQueue : myRequests;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Personal Overview Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <span>ساعات کارکرد ماه</span>
              <InfoTooltip
                text="مجموع ساعات حضور ثبت‌شده در ماه جاری نسبت به ساعت موظفی"
                align="start"
              />
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">
              {formatNumberFa(summary.workedHours)}
            </span>
            <span className="text-[11px] text-slate-500">
              از {formatNumberFa(summary.expectedHours)} ساعت
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
              <span>اضافه‌کاری ثبت‌شده</span>
              <InfoTooltip
                text="ساعات کار مازاد بر برنامه موظفی پس از تأیید مدیر مستقیم"
                iconClassName="h-3.5 w-3.5 text-emerald-700 hover:text-emerald-900"
              />
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-emerald-700">
              <Fingerprint className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-emerald-950">
              {formatNumberFa(summary.overtimeHours)}
            </span>
            <span className="text-[11px] text-emerald-700">ساعت</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
              <span>تأخیر / تعجیل</span>
              <InfoTooltip
                text="مجموع دقایق ورود دیرهنگام یا خروج زودتر از پایان شیفت در ماه جاری"
                iconClassName="h-3.5 w-3.5 text-amber-700 hover:text-amber-900"
              />
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-amber-700">
              <AlarmClock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-amber-950">
              {formatNumberFa(summary.lateMinutes + summary.earlyLeaveMinutes)}
            </span>
            <span className="text-[11px] text-amber-700">
              دقیقه ({toPersianDigits(summary.lateMinutes)} تأخیر)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">مانده مرخصی</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <CalendarDays className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 tabular-nums">
            <span className="text-xl font-bold text-slate-900">
              {formatNumberFa(currentUser.leaveBalanceDays)} روز
            </span>
            <span className="text-[11px] font-medium text-blue-900">
              استعلاجی: {formatNumberFa(currentUser.sickLeaveBalanceDays)}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400">استحقاقی / استعلاجی باقی‌مانده</p>
        </div>
      </section>

      {/* Visual Analytics Section */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3.5 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">تحلیل تصویری وضعیت کاری</h2>
            <p className="text-[11px] text-slate-500">
              مصرف مرخصی، مقایسه کارکرد و اضافه‌کاری و شاخص انضباط تردد
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {/* Leave usage bars */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-bold text-slate-800">مصرف مرخصی سالانه</div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-semibold text-slate-700">استحقاقی</span>
                <span className="font-bold text-blue-900">
                  {toPersianDigits(annualUsed)} مصرف‌شده / {toPersianDigits(annualQuota)} روز
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-200/70">
                <div
                  className="h-full rounded-full bg-blue-900 transition-all duration-500"
                  style={{ width: `${annualUsedPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-semibold text-slate-700">استعلاجی</span>
                <span className="font-bold text-emerald-800">
                  {toPersianDigits(sickUsed)} مصرف‌شده / {toPersianDigits(sickQuota)} روز
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-200/70">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                  style={{ width: `${sickUsedPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Worked / Expected / Overtime Bar Chart */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 text-xs font-bold text-slate-800">روند کارکرد و اضافه‌کاری</div>
            <div className="flex h-24 items-end justify-around gap-3 px-2">
              <div className="flex h-full flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                  {toPersianDigits(summary.expectedHours)}
                </span>
                <div
                  className="w-10 rounded-t-lg bg-slate-300 transition-all duration-500"
                  style={{ height: `${expectedBarPct}%` }}
                />
                <span className="text-[10px] font-semibold text-slate-500">موظفی</span>
              </div>
              <div className="flex h-full flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-bold text-blue-900 tabular-nums">
                  {toPersianDigits(summary.workedHours)}
                </span>
                <div
                  className="w-10 rounded-t-lg bg-blue-900 transition-all duration-500"
                  style={{ height: `${workedBarPct}%` }}
                />
                <span className="text-[10px] font-semibold text-slate-700">کارکرد</span>
              </div>
              <div className="flex h-full flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-bold text-emerald-800 tabular-nums">
                  {toPersianDigits(summary.overtimeHours)}
                </span>
                <div
                  className="w-10 rounded-t-lg bg-emerald-500 transition-all duration-500"
                  style={{ height: `${Math.min(100, overtimeBarPct)}%` }}
                />
                <span className="text-[10px] font-semibold text-emerald-800">اضافه‌کاری</span>
              </div>
            </div>
          </div>

          {/* Attendance Discipline */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" aria-hidden="true">
              <circle cx="40" cy="40" r="32" fill="none" stroke="#e2e8f0" strokeWidth="10" />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke="#10b981"
                strokeWidth="10"
                strokeDasharray={`${Math.round((disciplinePct / 100) * 201)} 201`}
                strokeLinecap="round"
              />
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-800">شاخص انضباط تردد</div>
              <div className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
                {toPersianDigits(disciplinePct)}٪
              </div>
              <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                {toPersianDigits(onTimeDays)} روز به‌موقع • {toPersianDigits(lateDays)} روز با
                تأخیر/تعجیل
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'overview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            ثبت درخواست و تردد من
          </button>

          {canReview && (
            <button
              type="button"
              onClick={() => setTab('approvals')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === 'approvals'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              کارتابل تأیید درخواست‌ها
              {pendingCount > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 tabular-nums">
                  {toPersianDigits(pendingCount)}
                </span>
              )}
            </button>
          )}

          {canConfig && (
            <button
              type="button"
              onClick={() => setTab('integration')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === 'integration'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              اتصال دستگاه / API
            </button>
          )}
        </div>

        {tab !== 'integration' && (
          <div className="flex flex-wrap gap-1">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  statusFilter === st
                    ? 'bg-sky-50 text-blue-900 ring-1 ring-sky-200'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {st === 'all' ? 'همه' : STATUS_META[st].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Integration Settings Tab (Admin) */}
      {tab === 'integration' && canConfig ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                اتصال به دستگاه / سامانه حضور و غیاب (API / Webhook)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                تنظیمات آماده فاز ۲ برای همگام‌سازی خودکار ترددها از دستگاه‌های سازمان.
              </p>
            </div>
            <Badge tone={enabled && lastSyncedAt ? 'sage' : 'slate'}>
              {enabled && lastSyncedAt ? `متصل (آخرین تست: ${lastSyncedAt})` : 'آماده پیکربندی'}
            </Badge>
          </div>

          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs leading-5 text-blue-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-900" />
            <span>
              کلید اتصال صرفاً در نشست مرورگر (sessionStorage) نگهداری می‌شود و در فاز دوم از طریق
              پراکسی امن سمت سرور فراخوانی خواهد شد.
            </span>
          </div>

          <form onSubmit={handleSaveIntegration} className="grid gap-4 md:grid-cols-2" noValidate>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نرم‌افزار / دستگاه حضور و غیاب
              </label>
              <select
                value={vendor}
                onChange={(e) => setVendor(e.target.value as AttendanceVendor)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium outline-none focus:border-blue-900 focus:bg-white"
              >
                {VENDORS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                آدرس وب‌هوک / API Endpoint
              </label>
              <input
                type="url"
                dir="ltr"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://attendance.avin-pharma.example/api/v1/webhook"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                کلید اتصال (API Key / Token)
              </label>
              <input
                type="password"
                dir="ltr"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="••••••••••••••••"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>

            <div className="flex items-end">
              <label className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
                فعال‌سازی همگام‌سازی خودکار ترددها
              </label>
            </div>

            {intError && (
              <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800 md:col-span-2">
                {intError}
              </p>
            )}

            <div className="flex justify-end md:col-span-2">
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900"
              >
                ذخیره تنظیمات و تست اتصال
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="grid gap-5 xl:grid-cols-12">
          {/* Request Form (shown on overview tab) */}
          {tab === 'overview' && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-4">
              <h2 className="text-sm font-bold text-slate-900">ثبت درخواست جدید</h2>
              <p className="mt-0.5 text-xs text-slate-500">مرخصی، مأموریت یا اصلاح تردد</p>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-[11px] text-blue-950">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-blue-900" />
                <span className="truncate">
                  تأییدکننده مستقیم:{' '}
                  {directApprover ? (
                    <strong className="font-bold">
                      {directApprover.fullName} — {directApprover.primaryTitle}
                    </strong>
                  ) : (
                    <span className="font-medium text-slate-500">
                      تعیین نشده (ارجاع به منابع انسانی / مدیر سیستم)
                    </span>
                  )}
                </span>
              </div>

              <form onSubmit={handleCreateRequest} className="mt-4 space-y-3" noValidate>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    نوع درخواست
                  </label>
                  <select
                    value={reqForm.type}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, type: e.target.value as AttendanceRequestType })
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium outline-none focus:border-blue-900 focus:bg-white"
                  >
                    {REQUEST_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      از تاریخ
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={reqForm.startDateJalali}
                      onChange={(e) => setReqForm({ ...reqForm, startDateJalali: e.target.value })}
                      placeholder="1405-10-05"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      تا تاریخ
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={reqForm.endDateJalali}
                      onChange={(e) => setReqForm({ ...reqForm, endDateJalali: e.target.value })}
                      placeholder="1405-10-05"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                    />
                  </div>
                </div>

                {needsTimeRange && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        از ساعت
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={reqForm.startTime ?? ''}
                        onChange={(e) => setReqForm({ ...reqForm, startTime: e.target.value })}
                        placeholder="08:30"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        تا ساعت
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={reqForm.endTime ?? ''}
                        onChange={(e) => setReqForm({ ...reqForm, endTime: e.target.value })}
                        placeholder="11:00"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    توضیحات / دلیل درخواست
                  </label>
                  <textarea
                    rows={3}
                    value={reqForm.reason}
                    onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
                    placeholder="توضیح مختصر برای مدیر مستقیم یا منابع انسانی..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                  />
                </div>

                {reqError && (
                  <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">
                    {reqError}
                  </p>
                )}

                <button
                  type="submit"
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-blue-900"
                >
                  <Plus className="h-4 w-4" />
                  ارسال درخواست
                </button>
              </form>
            </section>
          )}

          {/* Requests Status Table / Mobile Cards */}
          <section
            className={`${tab === 'overview' ? 'xl:col-span-8' : 'xl:col-span-12'} space-y-3`}
          >
            {visibleList.length === 0 ? (
              <EmptyState
                title="درخواستی ثبت نشده است"
                description="برای ثبت مرخصی، مأموریت یا اصلاح تردد از فرم ثبت درخواست استفاده کنید."
              />
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {visibleList.map((r) => {
                    const meta = STATUS_META[r.status];
                    const canDelete =
                      (r.employeeId === currentUser.id && r.status === 'pending') || canReview;
                    return (
                      <article
                        key={r.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900">{r.type}</div>
                            {tab === 'approvals' && (
                              <div className="text-[11px] font-medium text-blue-900">
                                {r.employeeName}
                              </div>
                            )}
                          </div>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
                          {toPersianDigits(r.startDateJalali)}
                          {r.endDateJalali !== r.startDateJalali
                            ? ` تا ${toPersianDigits(r.endDateJalali)}`
                            : ''}
                          {r.startTime
                            ? ` • ${toPersianDigits(r.startTime)}–${toPersianDigits(r.endTime ?? '')}`
                            : ''}
                        </div>
                        <p className="mt-1.5 text-xs leading-5 text-slate-600">{r.reason}</p>
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                          {tab === 'approvals' && r.status === 'pending' && (
                            <>
                              <Tooltip text="تأیید نهایی درخواست و کسر از مانده مرخصی در صورت نیاز">
                                <button
                                  type="button"
                                  onClick={() => handleReview(r, 'approved')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  تأیید
                                </button>
                              </Tooltip>
                              <Tooltip text="رد درخواست و بازگرداندن مانده مرخصی رزروشده">
                                <button
                                  type="button"
                                  onClick={() => handleReview(r, 'rejected')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  رد
                                </button>
                              </Tooltip>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-700"
                              aria-label="حذف درخواست"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-right text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          {tab === 'approvals' && (
                            <th className="whitespace-nowrap px-4 py-3 font-bold">همکار</th>
                          )}
                          <th className="whitespace-nowrap px-4 py-3 font-bold">نوع درخواست</th>
                          <th className="whitespace-nowrap px-4 py-3 font-bold">بازه زمانی</th>
                          <th className="px-4 py-3 font-bold">توضیحات</th>
                          <th className="whitespace-nowrap px-4 py-3 font-bold">وضعیت</th>
                          <th className="whitespace-nowrap px-4 py-3 font-bold">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleList.map((r) => {
                          const meta = STATUS_META[r.status];
                          const canDelete =
                            (r.employeeId === currentUser.id && r.status === 'pending') ||
                            canReview;
                          return (
                            <tr key={r.id} className="hover:bg-sky-50/40">
                              {tab === 'approvals' && (
                                <td className="whitespace-nowrap px-4 py-3 font-bold text-slate-900">
                                  {r.employeeName}
                                </td>
                              )}
                              <td className="whitespace-nowrap px-4 py-3 font-semibold text-blue-900">
                                {r.type}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                                <div>
                                  {toPersianDigits(r.startDateJalali)}
                                  {r.endDateJalali !== r.startDateJalali
                                    ? ` تا ${toPersianDigits(r.endDateJalali)}`
                                    : ''}
                                </div>
                                {r.startTime && (
                                  <div className="text-[10px] text-slate-400">
                                    {toPersianDigits(r.startTime)} تا{' '}
                                    {toPersianDigits(r.endTime ?? '')}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                <p className="line-clamp-2 max-w-xs">{r.reason}</p>
                                {r.reviewerName && (
                                  <p className="mt-0.5 text-[10px] text-slate-400">
                                    بررسی توسط {r.reviewerName} ({r.reviewedAt})
                                  </p>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <Badge tone={meta.tone}>{meta.label}</Badge>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <div className="flex items-center gap-1">
                                  {tab === 'approvals' && r.status === 'pending' && (
                                    <>
                                      <Tooltip text="تأیید نهایی درخواست همکار">
                                        <button
                                          type="button"
                                          onClick={() => handleReview(r, 'approved')}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                          aria-label="تأیید درخواست"
                                        >
                                          <CheckCircle2 className="h-4 w-4" />
                                        </button>
                                      </Tooltip>
                                      <Tooltip
                                        text="رد درخواست و بازگرداندن مانده مرخصی"
                                        align="end"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleReview(r, 'rejected')}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-600 hover:text-white"
                                          aria-label="رد درخواست"
                                        >
                                          <XCircle className="h-4 w-4" />
                                        </button>
                                      </Tooltip>
                                    </>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(r)}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-700"
                                      title="حذف درخواست"
                                      aria-label="حذف درخواست"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="حذف درخواست"
        message={`آیا از حذف درخواست «${deleteTarget?.type ?? ''}» مربوط به ${deleteTarget?.employeeName ?? ''} مطمئن هستید؟`}
        confirmLabel="حذف درخواست"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          try {
            attendanceService.deleteRequest(deleteTarget.id, currentUser.id, activeRole, overrides);
            onNotify('درخواست حذف شد.');
          } catch (err) {
            onNotify(err instanceof Error ? err.message : 'خطا در حذف درخواست');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
