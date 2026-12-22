import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Cake,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Footprints,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Pill,
  Plus,
  Send,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Vote,
} from 'lucide-react';
import type {
  CompanyId,
  DrugType,
  Employee,
  NewsEvent,
  PortalDatabase,
  RouteId,
  UserRole,
} from '../types';
import { getCompanyBrand } from '../data/brandConfig';
import { calendarService } from '../services/calendarService';
import { dashboardService } from '../services/dashboardService';
import { formatJalaliKey, getTodayJalali } from '../utils/jalali';
import { formatNumberFa, formatTomanFa, toPersianDigits } from '../utils/persian';
import { JalaliCalendarWidget } from '../components/dashboard/JalaliCalendarWidget';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

interface DashboardPageProps {
  db: PortalDatabase;
  currentUser: Employee;
  activeRole: UserRole;
  activeCompanyId: CompanyId | 'all';
  onNavigate: (route: RouteId) => void;
  onOpenPortfolio: (typeFilter?: DrugType | 'all') => void;
  onOpenHrDrawer: () => void;
  onOpenChatDrawer: () => void;
  onAddNewsToCalendar: (event: NewsEvent) => void;
  onCongratulateBirthday: (employeeId: string, greetingTemplate?: string) => void;
  onOpenEmployeeProfile: (employeeId: string) => void;
  onNotify: (message: string) => void;
}

const BANNER_GRADIENTS = {
  navy: 'from-slate-900 via-blue-950 to-blue-900',
  ocean: 'from-sky-900 via-sky-800 to-cyan-800',
  sage: 'from-emerald-900 via-teal-800 to-emerald-700',
  amber: 'from-slate-900 via-amber-900 to-amber-700',
};

export function DashboardPage({
  db,
  currentUser,
  activeRole,
  activeCompanyId,
  onNavigate,
  onOpenPortfolio,
  onOpenHrDrawer,
  onOpenChatDrawer,
  onAddNewsToCalendar,
  onCongratulateBirthday,
  onOpenEmployeeProfile,
  onNotify,
}: DashboardPageProps) {
  const currentUserId = currentUser.id;
  const userCompanyIds = currentUser.memberships.map((m) => m.companyId);

  const scopedEmployees =
    activeCompanyId === 'all'
      ? db.employees
      : db.employees.filter((e) => e.memberships.some((m) => m.companyId === activeCompanyId));

  const featuredEvents = db.newsEvents.filter((e) => {
    if (!e.featured) return false;
    if (activeCompanyId === 'all') return true;
    return e.companyId === 'group' || e.companyId === activeCompanyId;
  });

  const [slideIndex, setSlideIndex] = useState(0);
  const [drugSlideIndex, setDrugSlideIndex] = useState(0);
  const [widgetTab, setWidgetTab] = useState<'challenge' | 'polls'>('challenge');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [openCalendarCreateSignal, setOpenCalendarCreateSignal] = useState(0);

  const drugScopes = [
    {
      companyId: 'all' as const,
      label: 'کل هلدینگ اوین',
      produced: db.drugPortfolio.filter((d) => d.drugType === 'تولیدی').length,
      imported: db.drugPortfolio.filter((d) => d.drugType === 'وارداتی').length,
    },
    ...db.companies.map((c) => ({
      companyId: c.id,
      label: c.nameFa,
      produced: db.drugPortfolio.filter((d) => d.companyId === c.id && d.drugType === 'تولیدی')
        .length,
      imported: db.drugPortfolio.filter((d) => d.companyId === c.id && d.drugType === 'وارداتی')
        .length,
    })),
  ];

  // Sync drug KPI carousel with global subsidiary context
  useEffect(() => {
    const idx = drugScopes.findIndex((s) => s.companyId === activeCompanyId);
    if (idx >= 0) setDrugSlideIndex(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId]);

  useEffect(() => {
    if (featuredEvents.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % featuredEvents.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [featuredEvents.length]);

  useEffect(() => {
    if (activeCompanyId !== 'all') return;
    const timer = setInterval(() => {
      setDrugSlideIndex((prev) => (prev + 1) % drugScopes.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [activeCompanyId, drugScopes.length]);

  const totalPersonnel = scopedEmployees.length;
  const averageAge = Math.round(
    scopedEmployees.reduce((sum, emp) => sum + emp.age, 0) / Math.max(1, totalPersonnel),
  );
  const currentDrugScope = drugScopes[drugSlideIndex % drugScopes.length] ?? drugScopes[0];
  const currentEvent =
    featuredEvents[slideIndex % Math.max(1, featuredEvents.length)] ??
    db.newsEvents.find(
      (e) =>
        activeCompanyId === 'all' || e.companyId === 'group' || e.companyId === activeCompanyId,
    ) ??
    db.newsEvents[0];
  const birthdayEmployee = db.employees.find((e) => e.id === 'emp-02') ?? db.employees[0];
  const charityToman = db.challenge.totalPoints * db.challenge.pointsToTomanRate;
  const challengePercent = Math.min(100, Math.round((db.challenge.totalPoints / 5000) * 100));

  const todayKey = formatJalaliKey(getTodayJalali());
  const todayCalendarEvents = calendarService
    .getVisibleEvents(db.calendarEvents, currentUserId, activeRole, activeCompanyId, userCompanyIds)
    .filter((evt) => evt.dateJalali === todayKey);

  const liveNotifications = [
    ...todayCalendarEvents.slice(0, 2).map((evt) => ({
      id: `live-cal-${evt.id}`,
      type: 'milestone' as const,
      title: `امروز (${toPersianDigits(evt.timeLabel)}): ${evt.title}`,
      actionLabel: 'تقویم',
      employeeId: undefined as string | undefined,
      greetingTemplate: undefined as string | undefined,
      targetRoute: undefined as RouteId | undefined,
    })),
    ...db.notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      actionLabel: n.type === 'birthday' ? 'تبریک' : n.employeeId ? 'پروفایل' : 'مشاهده',
      employeeId: n.employeeId,
      greetingTemplate: n.greetingTemplate,
      targetRoute: n.targetRoute,
    })),
    ...db.sops.slice(0, 2).map((sop) => ({
      id: `live-sop-${sop.id}`,
      type: 'milestone' as const,
      title: `سند به‌روزشده: ${sop.title} (${sop.version})`,
      actionLabel: 'SOP',
      employeeId: undefined as string | undefined,
      greetingTemplate: undefined as string | undefined,
      targetRoute: 'academy' as RouteId,
    })),
  ].slice(0, 7);

  const activeScopeLabel =
    activeCompanyId === 'all'
      ? 'هلدینگ اوین'
      : getCompanyBrand(activeCompanyId, db.companies).nameFa;

  const handleChallengeComment = () => {
    try {
      dashboardService.addChallengeComment(currentUserId, commentText);
      setCommentText('');
      setCommentError('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'متن نظر نامعتبر است.');
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpenCalendarCreateSignal((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-blue-900"
          >
            <Plus className="h-3.5 w-3.5 text-amber-300" />
            <span>برنامه / جلسه جدید</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPortfolio('all')}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-50 hover:text-blue-900"
          >
            <Pill className="h-3.5 w-3.5 text-sky-700" />
            <span>سبد دارویی و مجوزها</span>
          </button>
          <button
            type="button"
            onClick={onOpenChatDrawer}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
            <span>گفتگوی سریع</span>
          </button>
        </div>

        <Badge tone="ice" className="hidden sm:inline-flex">
          نمای فعال: {activeScopeLabel}
        </Badge>
      </div>

      {/* Clickable KPI Strip */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('org-chart')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">پرسنل فعال</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-blue-900 transition group-hover:bg-blue-900 group-hover:text-white">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex w-full items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {formatNumberFa(totalPersonnel)}
              </span>
              <span className="text-xs text-slate-500">نفر</span>
            </div>
            <svg viewBox="0 0 64 20" className="h-5 w-16 text-sky-600" aria-hidden="true">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,16 14,13 26,14 38,9 50,7 62,3"
              />
            </svg>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-blue-900">
            <span>چارت سازمانی</span>
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenHrDrawer}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-right shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">میانگین سنی تیم</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-700 group-hover:text-white">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex w-full items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {formatNumberFa(averageAge)}
              </span>
              <span className="text-xs text-slate-500">سال</span>
            </div>
            <div className="flex h-5 items-end gap-1" aria-hidden="true">
              <span className="h-2.5 w-1.5 rounded-t bg-emerald-200" />
              <span className="h-5 w-1.5 rounded-t bg-emerald-600" />
              <span className="h-3.5 w-1.5 rounded-t bg-emerald-400" />
              <span className="h-2 w-1.5 rounded-t bg-emerald-200" />
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-emerald-700">
            <span>تحلیل منابع انسانی</span>
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
          </div>
        </button>

        {/* Interactive Clickable Drug License Rotator */}
        <div className="relative overflow-hidden rounded-2xl border border-blue-900/15 bg-gradient-to-l from-slate-900 to-blue-900 px-4 py-3.5 text-white shadow-sm sm:col-span-2">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-35" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenPortfolio('all')}
                className="flex items-center gap-2 text-right transition hover:opacity-90"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                  <Pill className="h-4 w-4 text-amber-300" />
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-bold text-white">سبد دارویی و مجوزها</div>
                  <div className="text-[11px] text-sky-200">{currentDrugScope.label}</div>
                </div>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setDrugSlideIndex((prev) => (prev - 1 + drugScopes.length) % drugScopes.length)
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                  aria-label="شرکت قبلی"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrugSlideIndex((prev) => (prev + 1) % drugScopes.length)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                  aria-label="شرکت بعدی"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenPortfolio('تولیدی')}
                className="group flex items-baseline justify-between rounded-xl bg-white/10 px-3 py-2 text-right backdrop-blur-xs transition hover:bg-white/20"
              >
                <span className="text-[11px] text-sky-200 group-hover:text-white">تولیدی ↙</span>
                <span className="text-lg font-bold text-white tabular-nums">
                  {formatNumberFa(currentDrugScope.produced)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPortfolio('وارداتی')}
                className="group flex items-baseline justify-between rounded-xl bg-white/10 px-3 py-2 text-right backdrop-blur-xs transition hover:bg-white/20"
              >
                <span className="text-[11px] text-sky-200 group-hover:text-white">وارداتی ↙</span>
                <span className="text-lg font-bold text-white tabular-nums">
                  {formatNumberFa(currentDrugScope.imported)}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5">
              {drugScopes.map((scope, i) => (
                <button
                  key={scope.label}
                  type="button"
                  onClick={() => setDrugSlideIndex(i)}
                  aria-label={`نمایش آمار ${scope.label}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === drugSlideIndex ? 'w-5 bg-amber-400' : 'w-1.5 bg-white/30'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Primary Column (8 cols) */}
        <div className="space-y-4 xl:col-span-8">
          {/* Compact Events & News Showcase Slider */}
          {currentEvent && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div
                className={`relative bg-gradient-to-l ${BANNER_GRADIENTS[currentEvent.bannerTone]} px-5 py-4 text-white lg:px-6 lg:py-5`}
              >
                <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-35" />
                <div className="relative z-10 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                      {currentEvent.eventType}
                    </span>
                    <span className="text-[11px] text-sky-100 tabular-nums">
                      {currentEvent.dateLabel}
                    </span>
                  </div>

                  <h2 className="text-lg leading-snug font-bold lg:text-xl">
                    {currentEvent.title}
                  </h2>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3 text-[11px] text-sky-100">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-amber-300" />
                        {currentEvent.location}
                      </span>
                      <span className="hidden items-center gap-1 tabular-nums sm:inline-flex">
                        <Users className="h-3.5 w-3.5 text-emerald-300" />
                        {formatNumberFa(currentEvent.attendeesCount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAddNewsToCalendar(currentEvent)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-amber-300" />
                        <span>افزودن به تقویم</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('news')}
                        className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-sky-50"
                      >
                        <span>جزئیات</span>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Slider dots */}
              <div className="flex items-center justify-between gap-2 bg-slate-50 px-4 py-2">
                <div className="flex items-center gap-1.5">
                  {featuredEvents.map((evt, idx) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === slideIndex
                          ? 'w-6 bg-blue-900'
                          : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                      }`}
                      aria-label={`نمایش رویداد ${idx + 1}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIndex(
                        (prev) => (prev - 1 + featuredEvents.length) % featuredEvents.length,
                      )
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    aria-label="اسلاید قبلی"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIndex((prev) => (prev + 1) % featuredEvents.length)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    aria-label="اسلاید بعدی"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Tabbed Daily Polls, Wellness Challenge & CSR */}
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  مشارکت روزانه، چالش سلامتی و مسئولیت اجتماعی
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  هر فعالیت شما به امتیاز جمعی و حمایت خیریه تبدیل می‌شود
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setWidgetTab('challenge')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    widgetTab === 'challenge'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5 text-emerald-600" />
                  <span>چالش و خیریه</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWidgetTab('polls')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    widgetTab === 'polls'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Vote className="h-3.5 w-3.5 text-blue-900" />
                  <span>نظرسنجی‌های روزانه</span>
                </button>
              </div>
            </div>

            <div className="p-5">
              {widgetTab === 'challenge' ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-l from-emerald-50/90 to-sky-50/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <Badge tone="sage">کمپین فعال CSR</Badge>
                        <h4 className="mt-2 text-base font-extrabold text-slate-900">
                          {db.challenge.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-600">{db.challenge.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        disabled={db.challenge.myCheckInToday}
                        onClick={() => dashboardService.checkInChallenge(currentUserId)}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          db.challenge.myCheckInToday
                            ? 'cursor-default bg-emerald-100 text-emerald-800'
                            : 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {db.challenge.myCheckInToday
                            ? 'فعالیت امروز ثبت شد (+۱۰۰)'
                            : 'ثبت فعالیت امروز (+۱۰۰ امتیاز)'}
                        </span>
                      </button>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 tabular-nums">
                          امتیاز جمعی: {formatNumberFa(db.challenge.totalPoints)} / ۵,۰۰۰
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-800 tabular-nums">
                          <HeartHandshake className="h-3.5 w-3.5" />
                          معادل کمک خیریه: {formatTomanFa(charityToman)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-emerald-200/70">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-600 transition-all duration-500"
                          style={{ width: `${challengePercent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        مقصد خیریه: {db.challenge.charityName}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-5 lg:grid-cols-2">
                    {/* Participants */}
                    <div>
                      <h5 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
                        <span>پیشتازان چالش</span>
                      </h5>
                      <div className="space-y-2">
                        {db.challenge.participants.slice(0, 5).map((p, idx) => {
                          const emp = db.employees.find((e) => e.id === p.employeeId);
                          return (
                            <button
                              key={p.employeeId}
                              type="button"
                              onClick={() => emp && onOpenEmployeeProfile(emp.id)}
                              className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-right transition hover:border-sky-200 hover:bg-sky-50/50"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="w-4 text-center text-xs font-bold text-slate-400 tabular-nums">
                                  {toPersianDigits(idx + 1)}
                                </span>
                                <Avatar
                                  initials={emp?.avatarInitials ?? 'هم'}
                                  styleIndex={emp?.avatarStyle}
                                  photoUrl={emp?.avatarPhotoUrl}
                                  size="xs"
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-slate-900">
                                    {emp?.fullName}
                                  </div>
                                  <div className="truncate text-[10px] text-slate-500">
                                    {p.lastActivityLabel}
                                  </div>
                                </div>
                              </div>
                              <Badge tone="sage" className="tabular-nums">
                                {formatNumberFa(p.points)} امتیاز
                              </Badge>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Inline comment thread */}
                    <div className="flex flex-col">
                      <h5 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <MessageCircle className="h-3.5 w-3.5 text-blue-900" />
                        <span>گفتگوی همراهان چالش</span>
                      </h5>
                      <div className="flex-1 space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 max-h-56 overflow-y-auto">
                        {db.challenge.comments.map((cmt) => {
                          const emp = db.employees.find((e) => e.id === cmt.employeeId);
                          return (
                            <div
                              key={cmt.id}
                              className="rounded-xl border border-slate-100 bg-white px-3 py-2"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-900">{emp?.fullName}</span>
                                <span className="text-slate-400 tabular-nums">{cmt.createdAt}</span>
                              </div>
                              <p className="mt-1 text-xs leading-5 text-slate-600">{cmt.text}</p>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleChallengeComment();
                          }}
                          placeholder="پیام انگیزشی یا گزارش فعالیت امروز..."
                          className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={handleChallengeComment}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-blue-900"
                          aria-label="ارسال نظر"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {commentError && (
                        <p className="mt-1.5 rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-medium text-orange-800">
                          {commentError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {db.polls.map((poll) => (
                    <div
                      key={poll.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4"
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{poll.question}</h4>
                        <Badge tone="ice">{poll.closingLabel}</Badge>
                      </div>
                      <div className="space-y-2.5">
                        {poll.options.map((opt) => {
                          const percent =
                            poll.totalVotes > 0
                              ? Math.round((opt.votes / poll.totalVotes) * 100)
                              : 0;
                          const selected = poll.votedOptionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => dashboardService.votePoll(poll.id, opt.id)}
                              className={`relative w-full overflow-hidden rounded-xl border p-2.5 text-right transition ${
                                selected
                                  ? 'border-blue-900 bg-white ring-1 ring-blue-900/20'
                                  : 'border-slate-200 bg-white hover:border-sky-300'
                              }`}
                            >
                              <div
                                className={`pointer-events-none absolute inset-y-0 right-0 transition-all duration-500 ${
                                  selected ? 'bg-sky-100/80' : 'bg-slate-100/80'
                                }`}
                                style={{ width: `${percent}%` }}
                              />
                              <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-semibold ${
                                    selected ? 'text-blue-950' : 'text-slate-700'
                                  }`}
                                >
                                  {selected && (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-900" />
                                  )}
                                  <span>{opt.label}</span>
                                </span>
                                <span className="font-bold text-slate-700 tabular-nums">
                                  {toPersianDigits(percent)}٪
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-3 text-[11px] text-slate-400 tabular-nums">
                        مجموع مشارکت: {formatNumberFa(poll.totalVotes)} رأی
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Side Column (4 cols) */}
        <div className="space-y-6 xl:col-span-4">
          {/* Smart Notifications: امروز چه خبره؟ (crisp 1-line items + action button) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Bell className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">امروز چه خبره؟</h3>
              </div>
              <Badge tone="amber" className="tabular-nums">
                {toPersianDigits(liveNotifications.length)}
              </Badge>
            </div>

            <div className="space-y-2">
              {liveNotifications.map((notif) => {
                const iconMap = {
                  birthday: <Cake className="h-3.5 w-3.5 text-amber-600" />,
                  new_hire: <UserPlus className="h-3.5 w-3.5 text-emerald-600" />,
                  anniversary: <Sparkles className="h-3.5 w-3.5 text-blue-900" />,
                  milestone: <Bell className="h-3.5 w-3.5 text-sky-700" />,
                };
                const bgMap = {
                  birthday: 'bg-amber-50/80 border-amber-100',
                  new_hire: 'bg-emerald-50/80 border-emerald-100',
                  anniversary: 'bg-sky-50/80 border-sky-100',
                  milestone: 'bg-slate-50 border-slate-100',
                };
                const handleAction = () => {
                  if (notif.type === 'birthday' && notif.employeeId) {
                    onCongratulateBirthday(notif.employeeId, notif.greetingTemplate);
                  } else if (notif.employeeId) {
                    onOpenEmployeeProfile(notif.employeeId);
                  } else if (notif.actionLabel === 'تقویم') {
                    document
                      .getElementById('dashboard-jalali-calendar')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  } else {
                    onNavigate(notif.targetRoute ?? 'academy');
                  }
                };
                return (
                  <div
                    key={notif.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${bgMap[notif.type]}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0">{iconMap[notif.type]}</span>
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {notif.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAction}
                      className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-blue-900 ring-1 ring-slate-200/80 transition hover:bg-sky-50"
                    >
                      {notif.actionLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Birthday Card with Chat Trigger */}
          <section className="overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-sky-50 p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <Cake className="h-4 w-4 text-amber-500" />
              <span>تولد همکار امروز</span>
            </div>
            <div className="mt-4 flex items-center gap-3.5">
              <Avatar
                initials={birthdayEmployee.avatarInitials}
                styleIndex={birthdayEmployee.avatarStyle}
                photoUrl={birthdayEmployee.avatarPhotoUrl}
                size="lg"
              />
              <div className="min-w-0">
                <h4 className="truncate text-sm font-extrabold text-slate-900">
                  {birthdayEmployee.fullName}
                </h4>
                <p className="truncate text-xs text-slate-600">{birthdayEmployee.primaryTitle}</p>
                <p className="mt-1 text-[11px] text-amber-700">
                  برای او آرزوی سلامتی و موفقیت روزافزون داریم!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onCongratulateBirthday(
                  birthdayEmployee.id,
                  `${birthdayEmployee.fullName.split(' ')[0]} عزیز، تولدت مبارک! با آرزوی سلامتی و موفقیت روزافزون در کنار تیم گروه دارویی اوین.`,
                )
              }
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
            >
              <MessageCircle className="h-4 w-4 text-amber-300" />
              <span>تولدشو تبریک بگو</span>
            </button>
          </section>

          {/* In-Place Interactive Jalali Calendar Widget */}
          <div id="dashboard-jalali-calendar">
            <JalaliCalendarWidget
              events={db.calendarEvents}
              companies={db.companies}
              activeCompanyId={activeCompanyId}
              currentUserId={currentUserId}
              userCompanyIds={userCompanyIds}
              activeRole={activeRole}
              openCreateSignal={openCalendarCreateSignal}
              onNotify={onNotify}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
