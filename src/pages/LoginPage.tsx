import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import type { Company } from '../types';
import { getCompanyBrand, GROUP_BRAND } from '../data/brandConfig';
import { loginSchema } from '../utils/schemas';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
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
        {/* Right (Visual Identity & Subsidiaries Showcase) */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-7 text-white lg:col-span-7 lg:p-12">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -right-16 bottom-12 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />

          <div className="relative z-10 animate-fade-up">
            <BrandLogo variant="light" />
            <div className="mt-10 max-w-xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-sky-100 backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>پورتال یکپارچه منابع انسانی، آموزش، کیفیت و ارتباطات</span>
              </div>
              <h1 className="text-3xl leading-[1.4] font-extrabold tracking-tight lg:text-4xl">
                هم‌افزایی هوشمند در خانواده{' '}
                <span className="text-sky-300">{GROUP_BRAND.nameFa}</span>
              </h1>
              <p className="mt-4 text-sm leading-7 text-slate-300 lg:text-[15px]">
                فضای کاری متمرکز برای راهبری سه شرکت تابعه، پایش شاخص‌های کلیدی دارویی، دسترسی به
                آکادمی و مستندات SOP، و تعامل سریع و ایمن همکاران.
              </p>
            </div>
          </div>

          {/* 3 Subsidiary Cards (Config-driven from brandConfig.ts) */}
          <div className="relative z-10 mt-10 animate-fade-up" style={{ animationDelay: '90ms' }}>
            <p className="mb-3 text-xs font-semibold text-slate-400">
              شرکت‌های تابعه {GROUP_BRAND.nameFa}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {companies.map((company) => {
                const active = company.id === activeCompanyId;
                const brand = getCompanyBrand(company.id);
                return (
                  <button
                    key={company.id}
                    type="button"
                    onClick={() => setActiveCompanyId(company.id)}
                    className={`group rounded-2xl border p-4 text-right transition ${
                      active
                        ? 'border-sky-300/60 bg-white/15 shadow-lg backdrop-blur-sm'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SubsidiaryMark brand={brand} size="sm" />
                      <span className="text-[10px] text-slate-300 tabular-nums">
                        تأسیس {company.establishedYear}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-sm font-bold text-white">{brand.nameFa}</h2>
                    <p className="mt-0.5 text-[11px] font-medium text-sky-200/80">{brand.nameEn}</p>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-slate-300">
                      {company.focusArea}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedCompany && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3 text-xs text-slate-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong className="text-white">{selectedCompany.nameFa}:</strong>{' '}
                    {selectedCompany.tagline}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] tabular-nums">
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

        {/* Left (Clean Authenticated Login Form — NO AI chatbot here!) */}
        <section className="flex flex-1 flex-col items-center justify-center p-6 lg:col-span-5 lg:p-12">
          <div className="w-full max-w-md animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-200/60 lg:p-8">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                  <Sparkles className="h-3 w-3" />
                  نسخه دموی مدیریتی (داده‌های کاملاً مصنوعی)
                </span>
                <h2 className="mt-4 text-2xl font-extrabold text-slate-900">ورود به پورتال</h2>
                <p className="mt-1.5 text-xs leading-6 text-slate-500">
                  برای بررسی کامل امکانات دمو، می‌توانید با یک کلیک وارد فضای مدیریتی شوید.
                </p>
              </div>

              {/* One-click Demo Login CTA */}
              <button
                type="button"
                onClick={onDemoLogin}
                className="group mb-5 flex w-full items-center justify-between rounded-2xl bg-gradient-to-l from-slate-900 to-blue-900 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-blue-950/20 transition hover:from-blue-950 hover:to-blue-800"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>ورود به دموی مدیریتی</span>
                </span>
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="bg-white px-3 text-slate-400">یا ورود با حساب سازمانی دمو</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    ایمیل سازمانی
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@avinpharma.demo"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3.5 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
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
                    <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type="password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3.5 text-left text-xs font-medium text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white focus:ring-2 focus:ring-blue-900/10"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-orange-50 px-3.5 py-2 text-xs font-medium text-orange-800 ring-1 ring-orange-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 transition hover:bg-slate-50"
                >
                  ورود با ایمیل سازمانی
                </button>
              </form>

              <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-[11px] leading-5 text-slate-500">
                <strong className="font-semibold text-slate-700">تأکید امنیتی:</strong> دستیارهای
                هوش مصنوعی داخلی صرفاً پس از احراز هویت در داخل پورتال در دسترس هستند. این دمو فاقد
                هرگونه اطلاعات واقعی یا اعتبارنامه حساس است ({toPersianDigits('۱۴۰۵')}).
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
