import { useState, type FormEvent } from 'react';
import { Award, BookOpen, CheckCircle2, Clock, Eye, Mail, Save, Sparkles } from 'lucide-react';
import type { Employee, PortalDatabase } from '../types';
import { AVATAR_PALETTE } from '../data/seed';
import { orgService } from '../services/orgService';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import { profileUpdateSchema } from '../utils/schemas';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

interface ProfilePageProps {
  db: PortalDatabase;
  currentUser: Employee;
  onOpenPublicProfile: (employeeId: string) => void;
}

export function ProfilePage({ db, currentUser, onOpenPublicProfile }: ProfilePageProps) {
  const [bio, setBio] = useState(currentUser.bio);
  const [email, setEmail] = useState(currentUser.email);
  const [avatarColor, setAvatarColor] = useState(currentUser.avatarColor);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const completedCourses = db.courses.filter((c) => c.completedByUserIds.includes(currentUser.id));
  const mandatoryRemaining = db.courses.filter(
    (c) => c.isMandatory && !c.completedByUserIds.includes(currentUser.id),
  );
  const activeCount = db.courses.length - completedCourses.length;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse({ bio, email, avatarColor });
    if (!parsed.success) {
      setStatusMsg({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'اطلاعات نامعتبر است',
      });
      return;
    }
    try {
      orgService.updateOwnProfile(currentUser.id, parsed.data);
      setStatusMsg({ type: 'ok', text: 'تغییرات فضای شخصی شما با موفقیت ذخیره شد.' });
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'خطا در ذخیره‌سازی تغییرات',
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Welcome Private Space Header */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="relative bg-gradient-to-l from-slate-900 via-blue-950 to-blue-900 p-6 text-white lg:p-7">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar
                initials={currentUser.avatarInitials}
                colorClass={avatarColor}
                size="xl"
                className="ring-4 ring-white/20"
              />
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] text-sky-100">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  <span>فضای شخصی شما</span>
                </div>
                <h2 className="mt-2 text-2xl font-extrabold">{currentUser.fullName}، خوش آمدید</h2>
                <p className="mt-1 text-xs text-sky-100/90">
                  {currentUser.primaryTitle} •{' '}
                  <span className="tabular-nums">
                    {toPersianDigits(currentUser.daysAtCompany)} روز همراهی با گروه دارویی اوین
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenPublicProfile(currentUser.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 transition hover:bg-sky-50"
            >
              <Eye className="h-4 w-4 text-blue-900" />
              <span>مشاهده پروفایل عمومی من</span>
            </button>
          </div>
        </div>

        {/* Course Counters */}
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
              <span>دوره‌های تکمیل‌شده</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-emerald-950 tabular-nums">
              {formatNumberFa(completedCourses.length)}
            </div>
          </div>

          <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
              <span>دوره‌های در حال یادگیری / فعال</span>
              <BookOpen className="h-4 w-4 text-blue-800" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatNumberFa(activeCount)}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
              <span>دوره‌های الزامی باقی‌مانده</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-amber-950 tabular-nums">
              {formatNumberFa(mandatoryRemaining.length)}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editable Profile Form */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h3 className="text-base font-extrabold text-slate-900">ویرایش اطلاعات شخصی</h3>
          <p className="mt-1 text-xs text-slate-500">
            تغییرات شما پس از اعتبارسنجی در لایه سرویس ذخیره می‌شود.
          </p>

          <form onSubmit={handleSave} className="mt-5 space-y-4" noValidate>
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                رنگ آواتار پروفایل
              </label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_PALETTE.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setAvatarColor(cls)}
                    className={`h-9 w-9 rounded-xl transition ${cls} ${
                      avatarColor === cls
                        ? 'ring-3 ring-sky-400 ring-offset-2'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    aria-label={`انتخاب رنگ ${cls}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                ایمیل سازمانی
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3.5 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                بیوگرافی کوتاه
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-6 outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>

            {statusMsg && (
              <p
                className={`rounded-xl px-4 py-2.5 text-xs font-medium ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-orange-50 text-orange-800 ring-1 ring-orange-200'
                }`}
              >
                {statusMsg.text}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
            >
              <Save className="h-4 w-4" />
              <span>ذخیره تغییرات پروفایل</span>
            </button>
          </form>
        </section>

        {/* Certificates */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Award className="h-5 w-5 text-amber-500" />
              <span>گواهینامه‌های من</span>
            </h3>
            <Badge tone="amber" className="tabular-nums">
              {toPersianDigits(currentUser.certificates.length)} مدرک
            </Badge>
          </div>

          {currentUser.certificates.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-6 text-center text-xs text-slate-400">
              هنوز گواهینامه‌ای برای شما صادر نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {currentUser.certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="rounded-2xl border border-amber-200/70 bg-gradient-to-l from-amber-50/70 to-white p-4"
                >
                  <h4 className="text-xs font-extrabold text-slate-900">{cert.title}</h4>
                  <p className="mt-1 text-[11px] text-slate-600">{cert.issuer}</p>
                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                    <span>تاریخ صدور: {cert.issuedAt}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono ring-1 ring-slate-200">
                      {cert.code}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
