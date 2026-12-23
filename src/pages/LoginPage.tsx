import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Lock,
  Pill,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { Company } from '../types';
import { getCompanyBrand, GROUP_BRAND } from '../data/brandConfig';
import { authService } from '../services/authService';
import type { DrugRecord } from '../types';
import { forgotPasswordSchema, loginSchema } from '../utils/schemas';
import { formatNumberFa } from '../utils/persian';
import { BrandLogo } from '../components/layout/BrandLogo';
import { SubsidiaryMark } from '../components/layout/SubsidiaryMark';
import { Modal } from '../components/ui/Modal';

interface LoginPageProps {
  companies: Company[];
  drugPortfolio: DrugRecord[];
  onLogin: (identifier: string) => string | null;
}

export function LoginPage({ companies, drugPortfolio, onLogin }: LoginPageProps) {
  const [identifier, setIdentifier] = useState('a.radmehr');
  const [password, setPassword] = useState('Avin@1405');
  const [error, setError] = useState('');
  const [activeCompanyId, setActiveCompanyId] = useState(companies[0]?.id ?? 'avin-darou');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotResult, setForgotResult] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];
  const drugLicensesCount = drugPortfolio.length;
  const selectedProduced = selectedCompany
    ? drugPortfolio.filter((d) => d.companyId === selectedCompany.id && d.drugType === 'تولیدی')
        .length
    : 0;
  const selectedImported = selectedCompany
    ? drugPortfolio.filter((d) => d.companyId === selectedCompany.id && d.drugType === 'وارداتی')
        .length
    : 0;

  const handleForgotSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ identifier: forgotIdentifier });
    if (!parsed.success) {
      setForgotResult({
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'مقدار نامعتبر است',
      });
      return;
    }
    setForgotResult(authService.requestPasswordReset(parsed.data.identifier));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = loginSchema.safeParse({ identifier, password });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'اطلاعات ورود نامعتبر است');
      return;
    }
    const loginErr = onLogin(result.data.identifier);
    setError(loginErr ?? '');
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 pharma-surface-dots lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-screen w-full flex-col lg:grid lg:h-screen lg:grid-cols-12">
        {/* Login Form Column */}
        <section className="order-1 flex flex-col items-center justify-center px-5 py-8 sm:px-8 lg:order-2 lg:col-span-5 lg:h-screen lg:px-10">
          <div className="mb-6 flex w-full max-w-md items-center justify-between lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="w-full max-w-md animate-fade-up">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-7">
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  پورتال رسمی سازمانی
                </span>
                <h2 className="mt-3 text-xl font-bold text-slate-900">ورود به سامانه</h2>
                <p className="mt-1 text-xs text-slate-500">
                  با نام کاربری، ایمیل شرکتی یا شماره تلفن خود وارد شوید.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    نام کاربری، ایمیل یا شماره تلفن
                  </label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-identifier"
                      type="text"
                      dir="ltr"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="a.radmehr / name@avin-pharma.example / 0912..."
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    رمز عبور
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type="password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
                    />
                  </div>
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotIdentifier(identifier);
                        setForgotResult(null);
                        setForgotOpen(true);
                      }}
                      className="text-[11px] font-semibold text-blue-900 hover:underline"
                    >
                      فراموشی رمز عبور؟
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-slate-900 to-blue-900 text-sm font-bold text-white shadow-md shadow-blue-950/20 transition hover:from-blue-950 hover:to-blue-800"
                >
                  <span>ورود به سامانه</span>
                  <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                </button>
              </form>

              <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
                دستیارهای هوش مصنوعی، کارتابل تردد و رزومه‌بانک صرفاً پس از احراز هویت در دسترس
                هستند.
              </div>
            </div>
          </div>
        </section>

        {/* Edge-to-Edge Dark Navy Brand Panel */}
        <section className="relative order-2 flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white sm:p-8 lg:order-1 lg:col-span-7 lg:h-screen lg:p-10">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

          {/* Top Brand Header */}
          <div className="relative z-10 animate-fade-up">
            <div className="hidden lg:block">
              <BrandLogo variant="light" />
            </div>
            <div className="max-w-xl lg:mt-6">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-sky-100">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>سامانه یکپارچه هلدینگ و شرکت‌های تابعه</span>
              </div>
              <h1 className="text-2xl leading-[1.35] font-bold tracking-tight lg:text-3xl">
                هم‌افزایی هوشمند در <span className="text-sky-300">{GROUP_BRAND.nameFa}</span>
              </h1>
              <p className="mt-2 text-xs leading-6 text-slate-300 lg:text-sm">
                مدیریت یکپارچه سرمایه انسانی، تردد و مرخصی، سبد دارویی، آکادمی، مستندات SOP و
                ارتباطات داخلی.
              </p>
            </div>
          </div>

          {/* Center Translucent Holding Highlights Card */}
          <div className="relative z-10 my-6 rounded-3xl border border-white/15 bg-white/8 p-5 backdrop-blur-md lg:my-0">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-100">نمای کلی هلدینگ</span>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
                زیرساخت فعال
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-3.5">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="text-lg font-bold text-white tabular-nums">
                  {formatNumberFa(companies.length)} شرکت تابعه
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">ساختار تک‌رکورد یکپارچه</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-3.5">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                  <Pill className="h-4 w-4" />
                </div>
                <div className="text-lg font-bold text-white tabular-nums">
                  {formatNumberFa(drugLicensesCount)} مجوز دارویی
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">سبد تولیدی و وارداتی</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-3.5">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
                  <CalendarCheck2 className="h-4 w-4" />
                </div>
                <div className="text-sm leading-6 font-bold text-white">تقویم و آکادمی یکپارچه</div>
                <div className="mt-0.5 text-[11px] text-slate-300">SOP، LMS و کارتابل تردد</div>
              </div>
            </div>
          </div>

          {/* Bottom Subsidiaries Showcase */}
          <div className="relative z-10">
            <p className="mb-2.5 text-[11px] font-semibold text-slate-400">
              شرکت‌های تابعه {GROUP_BRAND.nameFa}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {companies.slice(0, 6).map((company) => {
                const active = company.id === activeCompanyId;
                const brand = getCompanyBrand(company.id, companies);
                return (
                  <button
                    key={company.id}
                    type="button"
                    onClick={() => setActiveCompanyId(company.id)}
                    className={`rounded-2xl border p-3 text-right transition ${
                      active
                        ? 'border-sky-300/60 bg-white/15 shadow-lg backdrop-blur-sm'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SubsidiaryMark brand={brand} size="sm" />
                      <span className="text-[10px] text-slate-300 tabular-nums">
                        {company.establishedYear}
                      </span>
                    </div>
                    <h2 className="mt-2 text-xs font-bold text-white">{brand.nameFa}</h2>
                    <p className="mt-0.5 text-[10px] text-sky-200/80">{brand.nameEn}</p>
                  </button>
                );
              })}
            </div>

            {selectedCompany && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/40 px-3.5 py-2.5 text-[11px] text-slate-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>
                    <strong className="text-white">{selectedCompany.nameFa}:</strong>{' '}
                    {selectedCompany.focusArea}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sky-200">تولیدی: {formatNumberFa(selectedProduced)}</span>
                  <span className="text-amber-200">
                    وارداتی: {formatNumberFa(selectedImported)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="بازیابی رمز عبور"
        subtitle="نام کاربری، ایمیل سازمانی یا شماره تلفن خود را وارد کنید"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="forgot-identifier"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              نام کاربری، ایمیل یا شماره تلفن
            </label>
            <input
              id="forgot-identifier"
              type="text"
              dir="ltr"
              value={forgotIdentifier}
              onChange={(e) => setForgotIdentifier(e.target.value)}
              placeholder="a.radmehr / email / 0912..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          {forgotResult && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs leading-5 ${
                forgotResult.ok
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                  : 'bg-red-50 text-red-700 ring-1 ring-red-200'
              }`}
            >
              <p className="font-bold">{forgotResult.message}</p>
              {forgotResult.ok && (
                <p className="mt-1 text-[11px] opacity-85">
                  پیش‌نمایش: ارسال واقعی کد یک‌بارمصرف (OTP) از طریق پیامک یا ایمیل در فاز ۲ به سرور
                  متصل می‌شود.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              بستن
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              ارسال درخواست بازیابی
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
