import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import type { Company } from '../types';
import { getCompanyBrand, GROUP_BRAND } from '../data/brandConfig';
import { loginSchema } from '../utils/schemas';
import { formatNumberFa } from '../utils/persian';
import { BrandLogo } from '../components/layout/BrandLogo';
import { SubsidiaryMark } from '../components/layout/SubsidiaryMark';

interface LoginPageProps {
  companies: Company[];
  onDemoLogin: () => void;
  onEmailLogin: (email: string) => string | null;
}

export function LoginPage({ companies, onDemoLogin, onEmailLogin }: LoginPageProps) {
  const [email, setEmail] = useState('a.radmehr@avinpharma.demo');
  const [password, setPassword] = useState('demo1405');
  const [error, setError] = useState('');
  const [activeCompanyId, setActiveCompanyId] = useState(companies[0]?.id ?? 'avin-darou');

  const selectedCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'اطلاعات ورود نامعتبر است');
      return;
    }
    const loginErr = onEmailLogin(result.data.email);
    setError(loginErr ?? '');
  };

  return (
    <div className="min-h-screen bg-slate-50 pharma-surface-dots">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:grid lg:grid-cols-12">
        {/* Login Form — rendered FIRST on mobile so primary CTA is above the fold without scrolling */}
        <section className="order-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:order-2 lg:col-span-5 lg:p-8">
          <div className="mb-4 flex w-full max-w-md items-center justify-between lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="w-full max-w-md animate-fade-up">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-lg shadow-slate-200/50 sm:p-6">
              <div className="mb-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                  <Sparkles className="h-3 w-3" />
                  دموی مدیریتی • داده‌های مصنوعی
                </span>
                <h2 className="mt-3 text-xl font-bold text-slate-900">ورود به پورتال</h2>
              </div>

              {/* Primary one-click Demo CTA */}
              <button
                type="button"
                onClick={onDemoLogin}
                className="group mb-4 flex w-full items-center justify-between rounded-2xl bg-gradient-to-l from-slate-900 to-blue-900 px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-950/20 transition hover:from-blue-950 hover:to-blue-800"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>ورود به دموی مدیریتی</span>
                </span>
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </button>

              <div className="relative my-3.5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="bg-white px-2.5 text-slate-400">یا ورود با حساب دمو</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    ایمیل سازمانی
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@avinpharma.demo"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1 block text-xs font-semibold text-slate-700"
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
                      placeholder="••••••"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800 ring-1 ring-orange-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 transition hover:bg-slate-50"
                >
                  ورود با ایمیل سازمانی
                </button>
              </form>

              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                ارزیابان می‌توانند با سایر ایمیل‌های دمو مانند{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-700">
                  s.kazemi@avinpharma.demo
                </code>{' '}
                وارد شوند.
              </p>

              <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[10px] leading-4 text-slate-500">
                دستیارهای هوش مصنوعی داخلی فقط پس از ورود فعال هستند.
              </div>
            </div>
          </div>
        </section>

        {/* Visual Identity & Subsidiaries Showcase */}
        <section className="relative order-2 flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white sm:p-7 lg:order-1 lg:col-span-7 lg:p-10">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />

          <div className="relative z-10 animate-fade-up">
            <div className="hidden lg:block">
              <BrandLogo variant="light" />
            </div>
            <div className="max-w-xl lg:mt-8">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-sky-100">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>پورتال یکپارچه گروه و شرکت‌های تابعه</span>
              </div>
              <h1 className="text-2xl leading-[1.38] font-bold tracking-tight lg:text-3xl">
                هم‌افزایی هوشمند در <span className="text-sky-300">{GROUP_BRAND.nameFa}</span>
              </h1>
              <p className="mt-2.5 text-xs leading-6 text-slate-300 lg:text-sm">
                مرکز فرماندهی منابع انسانی، آکادمی، مستندات SOP و ارتباطات داخلی.
              </p>
            </div>
          </div>

          {/* 3 Subsidiary Cards */}
          <div className="relative z-10 mt-6 lg:mt-8">
            <p className="mb-2.5 text-[11px] font-semibold text-slate-400">
              شرکت‌های تابعه {GROUP_BRAND.nameFa}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {companies.map((company) => {
                const active = company.id === activeCompanyId;
                const brand = getCompanyBrand(company.id);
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
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-sky-200">
                    تولیدی: {formatNumberFa(selectedCompany.producedDrugs)}
                  </span>
                  <span className="text-amber-200">
                    وارداتی: {formatNumberFa(selectedCompany.importedDrugs)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
