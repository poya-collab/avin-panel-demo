import { useEffect, useState, type ReactNode } from 'react';
import {
  Bot,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  Newspaper,
  Pill,
  Plus,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { Company, CompanyId, Employee, RouteId, UserRole } from '../../types';
import { getCompanyBrand, GROUP_BRAND } from '../../data/brandConfig';
import { canAccessDataImport, canCreateCompany, ROLE_LABELS } from '../../utils/permissions';
import { lockBodyScroll } from '../../utils/bodyScrollLock';
import { toPersianDigits } from '../../utils/persian';
import { Avatar } from '../ui/Avatar';
import { InfoTooltip, Tooltip } from '../common/Tooltip';
import { BrandLogo } from './BrandLogo';
import { SubsidiaryIcon } from './SubsidiaryIcon';

interface AppShellProps {
  currentRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  companies: Company[];
  activeCompanyId: CompanyId | 'all';
  onCompanyChange: (companyId: CompanyId | 'all') => void;
  onOpenCreateCompany: () => void;
  onOpenPermissions: () => void;
  currentUser: Employee;
  activeRole: UserRole;
  actualRole?: UserRole;
  onRoleChange: (role: UserRole) => void;
  unreadChatCount: number;
  onOpenChatDrawer: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: RouteId;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', label: 'پیشخوان', shortLabel: 'خانه', icon: Home },
  { id: 'portfolio', label: 'سبد دارویی و مجوزها', shortLabel: 'داروها', icon: Pill },
  { id: 'org-chart', label: 'چارت سازمانی', shortLabel: 'چارت', icon: Network },
  { id: 'news', label: 'اخبار و رویدادها', shortLabel: 'رویدادها', icon: Newspaper },
  { id: 'academy', label: 'آکادمی، SOP و رزومه', shortLabel: 'آکادمی', icon: GraduationCap },
  { id: 'attendance', label: 'تردد و مرخصی', shortLabel: 'تردد', icon: Clock },
  { id: 'messages', label: 'پیام‌ها و گفتگو', shortLabel: 'چت', icon: MessageSquare },
  { id: 'import', label: 'ورود و خروجی اطلاعات', shortLabel: 'داده‌ها', icon: FileSpreadsheet },
  { id: 'ai-hub', label: 'هوش مصنوعی اوین', shortLabel: 'AI', icon: Bot },
  { id: 'profile', label: 'پروفایل من', shortLabel: 'پروفایل', icon: User },
];

const ROUTE_TITLES: Record<RouteId, { title: string; shortTitle: string; subtitle: string }> = {
  dashboard: {
    title: 'پیشخوان گروه دارویی اوین',
    shortTitle: 'پیشخوان',
    subtitle: 'شاخص‌های کلیدی، رویدادها و تقویم تعاملی',
  },
  portfolio: {
    title: 'سبد دارویی و مجوزها',
    shortTitle: 'سبد دارویی',
    subtitle: 'فهرست محصولات تولیدی و وارداتی شرکت‌های تابعه',
  },
  news: {
    title: 'اخبار و رویدادهای سازمانی',
    shortTitle: 'اخبار و رویدادها',
    subtitle: 'آرشیو گردهمایی‌ها، نمایشگاه‌ها و کنگره‌های علمی',
  },
  'org-chart': {
    title: 'چارت سازمانی چندشرکتی',
    shortTitle: 'چارت سازمانی',
    subtitle: 'ساختار یکپارچه شرکت‌های تابعه',
  },
  academy: {
    title: 'آکادمی اوین، SOP و رزومه‌بانک',
    shortTitle: 'آکادمی و SOP',
    subtitle: 'آموزش‌ها، مستندات کنترل‌شده و جذب',
  },
  attendance: {
    title: 'تردد، مرخصی و مأموریت',
    shortTitle: 'تردد و مرخصی',
    subtitle: 'کارکرد ماهانه، ثبت درخواست‌ها و کارتابل تأیید',
  },
  import: {
    title: 'مرکز ورود و خروجی اطلاعات (Excel / CSV)',
    shortTitle: 'ورود/خروجی',
    subtitle: 'واردسازی گروهی، نگاشت ستون‌ها و خروجی اکسل',
  },
  messages: {
    title: 'پیام‌رسان داخلی سازمان',
    shortTitle: 'پیام‌ها',
    subtitle: 'گفتگوهای خصوصی و گروهی همکاران',
  },
  'ai-hub': {
    title: 'مرکز هوش مصنوعی اوین',
    shortTitle: 'هوش مصنوعی',
    subtitle: 'دستیارهای تخصصی فروش، کیفیت و منابع انسانی',
  },
  profile: {
    title: 'پروفایل سازمانی من',
    shortTitle: 'پروفایل من',
    subtitle: 'اطلاعات کاربری، مدارک، دوره‌ها و تنظیمات',
  },
};

export function AppShell({
  currentRoute,
  onNavigate,
  companies,
  activeCompanyId,
  onCompanyChange,
  onOpenCreateCompany,
  onOpenPermissions,
  currentUser,
  activeRole,
  actualRole,
  onRoleChange,
  unreadChatCount,
  onOpenChatDrawer,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companiesExpanded, setCompaniesExpanded] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    return lockBodyScroll();
  }, [mobileMenuOpen]);

  const activeCompanyLabel =
    activeCompanyId === 'all'
      ? 'همه شرکت‌ها'
      : getCompanyBrand(activeCompanyId, companies).shortName;

  const handleNav = (route: RouteId) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <BrandLogo variant="light" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="بستن منو"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Collapsible Global Subsidiary Switcher */}
      <div className="border-b border-white/10 px-3 py-2.5">
        <button
          type="button"
          onClick={() => setCompaniesExpanded((v) => !v)}
          aria-expanded={companiesExpanded}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-right transition hover:bg-white/5"
        >
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-400">
              <span>شرکت</span>
              <InfoTooltip
                text="فیلتر اطلاعات کل پورتال بر اساس شرکت انتخاب‌شده"
                position="bottom"
                align="start"
                iconClassName="h-3 w-3 text-slate-400 hover:text-sky-200"
              />
            </p>
            <p className="truncate text-[11px] font-bold text-sky-200">{activeCompanyLabel}</p>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
              companiesExpanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {companiesExpanded && (
          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => onCompanyChange('all')}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                activeCompanyId === 'all'
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SubsidiaryIcon iconKey={GROUP_BRAND.iconKey} className="h-3.5 w-3.5" />
              <span className="truncate">همه شرکت‌ها (هلدینگ)</span>
            </button>
            {companies.map((c) => {
              const brand = getCompanyBrand(c.id, companies);
              const active = activeCompanyId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onCompanyChange(c.id)}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-white/15 text-white ring-1 ring-white/25'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <SubsidiaryIcon iconKey={brand.iconKey} className="h-3.5 w-3.5" />
                  <span className="truncate">{brand.nameFa}</span>
                </button>
              );
            })}
            {canCreateCompany(activeRole, currentUser.permissionOverrides) && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenCreateCompany();
                }}
                className="mt-1 flex w-full items-center gap-1.5 rounded-xl border border-dashed border-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 transition hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>شرکت جدید</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="منوی اصلی">
        {NAV_ITEMS.filter(
          (item) =>
            item.id !== 'import' ||
            canAccessDataImport(activeRole, currentUser.permissionOverrides),
        ).map((item) => {
          const Icon = item.icon;
          const active = currentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`group flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 ${active ? 'text-blue-900' : 'text-slate-400 group-hover:text-sky-200'}`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'messages' && unreadChatCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                    active ? 'bg-amber-400 text-slate-900' : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {toPersianDigits(unreadChatCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Role switcher (strictly visible only when underlying authenticated account is admin) */}
      {(actualRole ?? currentUser.systemRole) === 'admin' && (
        <div className="space-y-2 border-t border-white/10 px-4 py-3">
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>نمایش با نقش (تست دسترسی)</span>
              <InfoTooltip
                text="تغییر موقت دید پورتال برای بررسی دسترسی نقش‌های مختلف"
                align="start"
                iconClassName="h-3 w-3 text-slate-400 hover:text-emerald-300"
              />
            </div>
            <select
              value={activeRole}
              onChange={(e) => onRoleChange(e.target.value as UserRole)}
              aria-label="نمایش با نقش (تست دسترسی)"
              className="w-full rounded-xl border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white outline-none transition focus:border-sky-400"
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          {activeRole === 'admin' && (
            <Tooltip
              text="تنظیم دقیق مجوزهای دسترسی هر همکار در ماژول‌های پورتال"
              className="w-full"
            >
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPermissions();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>مدیریت دسترسی‌ها</span>
              </button>
            </Tooltip>
          )}
        </div>
      )}

      {/* Footer actions */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>خروج از پورتال</span>
        </button>
      </div>
    </div>
  );

  const routeMeta = ROUTE_TITLES[currentRoute];

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar (compact ~232px) */}
      <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="منوی موبایل"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 lg:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="باز کردن منو"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base lg:text-lg">
                  <span className="sm:hidden">{routeMeta.shortTitle}</span>
                  <span className="hidden sm:inline">{routeMeta.title}</span>
                </h1>
                <p className="hidden truncate text-[11px] text-slate-500 md:block">
                  {routeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Tooltip
                text="فیلتر اطلاعات کل پورتال بر اساس شرکت انتخاب‌شده"
                position="bottom"
                align="end"
              >
                <select
                  value={activeCompanyId}
                  onChange={(e) => onCompanyChange(e.target.value as CompanyId | 'all')}
                  aria-label="تغییر شرکت تابعه فعال"
                  className="h-9 max-w-[116px] rounded-xl border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold text-slate-800 outline-none transition hover:border-sky-300 focus:border-blue-900 sm:max-w-[165px] sm:px-2.5"
                >
                  <option value="all">همه شرکت‌ها (هلدینگ)</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>
              </Tooltip>

              <button
                type="button"
                onClick={onOpenChatDrawer}
                className="relative inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-sky-200 hover:bg-sky-50 hover:text-blue-900"
                aria-label="باز کردن کشوی گفتگو"
              >
                <MessageSquare className="h-4 w-4" />
                <span className="hidden sm:inline">گفتگو</span>
                {unreadChatCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950 tabular-nums">
                    {toPersianDigits(unreadChatCount)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-1.5 pl-3 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <Avatar
                  initials={currentUser.avatarInitials}
                  styleIndex={currentUser.avatarStyle}
                  photoUrl={currentUser.avatarPhotoUrl}
                  size="xs"
                />
                <div className="hidden text-right leading-tight sm:block">
                  <div className="text-xs font-bold text-slate-900">{currentUser.fullName}</div>
                  <div className="text-[10px] text-slate-500">{ROLE_LABELS[activeRole]}</div>
                </div>
              </button>
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 py-4 pb-24 lg:px-6 lg:py-5 lg:pb-7">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-1.5 py-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.filter((i) =>
            ['dashboard', 'portfolio', 'org-chart', 'academy', 'attendance', 'messages'].includes(
              i.id,
            ),
          ).map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  active ? 'bg-sky-50 text-blue-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="mb-0.5 h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
                {item.id === 'messages' && unreadChatCount > 0 && (
                  <span className="absolute top-1 left-2 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
