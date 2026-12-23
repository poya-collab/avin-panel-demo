import { useRef, useState, type FormEvent } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Save,
  Sparkles,
} from 'lucide-react';
import type { Employee, PortalDatabase, RouteId } from '../types';
import { fileStorageService } from '../services/fileStorageService';
import { orgService } from '../services/orgService';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import { passwordChangeSchema, profileUpdateSchema } from '../utils/schemas';
import { Avatar, AVATAR_STYLE_COUNT } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { FileUploadZone } from '../components/ui/FileUploadZone';
import { TagInput } from '../components/ui/TagInput';

interface ProfilePageProps {
  db: PortalDatabase;
  currentUser: Employee;
  onOpenPublicProfile: (employeeId: string) => void;
  onNavigate: (route: RouteId) => void;
}

export function ProfilePage({
  db,
  currentUser,
  onOpenPublicProfile,
  onNavigate,
}: ProfilePageProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [handle, setHandle] = useState(currentUser.handle);
  const [bio, setBio] = useState(currentUser.bio);
  const [email, setEmail] = useState(currentUser.email);
  const [phoneExt, setPhoneExt] = useState(currentUser.phoneExt);
  const [directPhone, setDirectPhone] = useState(currentUser.directPhone ?? '');
  const [mobilePhone, setMobilePhone] = useState(currentUser.mobilePhone ?? '');
  const [officeLocation, setOfficeLocation] = useState(currentUser.officeLocation);
  const [linkedinUrl, setLinkedinUrl] = useState(currentUser.linkedinUrl ?? '');
  const [skills, setSkills] = useState<string[]>(currentUser.skills);
  const [languages, setLanguages] = useState<string[]>(currentUser.languages);
  const [avatarStyle, setAvatarStyle] = useState(currentUser.avatarStyle ?? 0);
  const [avatarPhotoUrl, setAvatarPhotoUrl] = useState<string | undefined>(
    currentUser.avatarPhotoUrl,
  );
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Password change state (Phase 2 backend-ready UI)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const completedCourses = db.courses.filter((c) => c.completedByUserIds.includes(currentUser.id));
  const mandatoryRemaining = db.courses.filter(
    (c) => c.isMandatory && !c.completedByUserIds.includes(currentUser.id),
  );
  const activeCount = db.courses.length - completedCourses.length;
  const progressPct = Math.round((completedCourses.length / Math.max(1, db.courses.length)) * 100);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileStorageService.saveProfileImage(file);
      setAvatarPhotoUrl(dataUrl);
      setStatusMsg({ type: 'ok', text: 'تصویر پروفایل آماده ذخیره است.' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'خطا در بارگذاری تصویر',
      });
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse({
      handle,
      bio,
      email,
      phoneExt,
      directPhone,
      mobilePhone,
      linkedinUrl,
      officeLocation,
      skills,
      languages,
      avatarColor: currentUser.avatarColor,
      avatarStyle,
      avatarPhotoUrl,
    });
    if (!parsed.success) {
      setStatusMsg({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'اطلاعات نامعتبر است',
      });
      return;
    }
    try {
      orgService.updateOwnProfile(currentUser.id, parsed.data);
      setStatusMsg({ type: 'ok', text: 'تغییرات پروفایل شما با موفقیت ذخیره شد.' });
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'خطا در ذخیره‌سازی تغییرات',
      });
    }
  };

  const handlePasswordChange = (e: FormEvent) => {
    e.preventDefault();
    const parsed = passwordChangeSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setPwMsg({ type: 'err', text: parsed.error.issues[0]?.message ?? 'اطلاعات رمز نامعتبر است' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwMsg({
      type: 'ok',
      text: 'درخواست تغییر رمز عبور در پیش‌نمایش ثبت شد (تغییر واقعی رمز عبور در فاز ۲ به احراز هویت سرور متصل می‌شود).',
    });
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Executive Profile Header */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="relative bg-gradient-to-l from-slate-900 via-blue-950 to-blue-900 p-6 text-white">
          <div className="pharma-grid-bg pointer-events-none absolute inset-0 opacity-35" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar
                  initials={currentUser.avatarInitials}
                  styleIndex={avatarStyle}
                  photoUrl={avatarPhotoUrl}
                  size="xl"
                  className="ring-4 ring-white/20"
                />
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="absolute -bottom-1 -left-1 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-md transition hover:bg-amber-300"
                  title="آپلود تصویر پروفایل"
                  aria-label="آپلود تصویر پروفایل"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] text-sky-100">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  <span dir="ltr">@{currentUser.handle}</span>
                </div>
                <h2 className="mt-1.5 text-xl font-bold sm:text-2xl">{currentUser.fullName}</h2>
                <p className="mt-0.5 text-xs text-sky-100/90">
                  {currentUser.primaryTitle} •{' '}
                  <span className="tabular-nums">
                    {toPersianDigits(currentUser.daysAtCompany)} روز سابقه در گروه
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenPublicProfile(currentUser.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 transition hover:bg-sky-50"
            >
              <Eye className="h-4 w-4 text-blue-900" />
              <span>مشاهده پروفایل رسمی</span>
            </button>
          </div>
        </div>

        {/* Courses, Leave & Progress Strip */}
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
              <span>دوره‌های تکمیل‌شده</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-950 tabular-nums">
              {formatNumberFa(completedCourses.length)}
            </div>
          </div>

          <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
              <span>در حال یادگیری</span>
              <BookOpen className="h-4 w-4 text-blue-800" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {formatNumberFa(activeCount)}
              </span>
              <span className="text-[11px] font-bold text-blue-900 tabular-nums">
                {toPersianDigits(progressPct)}٪ پیشرفت
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
              <span>الزامی باقی‌مانده</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-amber-950 tabular-nums">
              {formatNumberFa(mandatoryRemaining.length)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-right transition hover:border-indigo-300"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
              <span>مانده مرخصی سالانه</span>
              <CalendarDays className="h-4 w-4 text-indigo-700" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-indigo-950 tabular-nums">
                {formatNumberFa(currentUser.leaveBalanceDays)} روز
              </span>
              <span className="text-[10px] font-bold text-indigo-700">تقویم ←</span>
            </div>
          </button>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Edit Form */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">اطلاعات فردی، تماس و نام کاربری</h3>

          <form onSubmit={handleSave} className="mt-4 space-y-4" noValidate>
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                انتخاب آواتار شرکتی (یا استفاده از عکس بارگذاری‌شده)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {Array.from({ length: AVATAR_STYLE_COUNT }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setAvatarPhotoUrl(undefined);
                      setAvatarStyle(idx);
                    }}
                    className={`rounded-2xl p-0.5 transition ${
                      !avatarPhotoUrl && avatarStyle === idx
                        ? 'ring-2 ring-blue-900 ring-offset-2'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    aria-label={`آواتار ${idx + 1}`}
                  >
                    <Avatar initials={currentUser.avatarInitials} styleIndex={idx} size="sm" />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  نام کاربری (@handle)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ایمیل سازمانی
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">تلفن ثابت</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={directPhone}
                  onChange={(e) => setDirectPhone(e.target.value)}
                  placeholder="021-88771101"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">داخلی</label>
                <input
                  type="text"
                  value={phoneExt}
                  onChange={(e) => setPhoneExt(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  تلفن همراه
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={mobilePhone}
                  onChange={(e) => setMobilePhone(e.target.value)}
                  placeholder="09124564566"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  دفتر / طبقه
                </label>
                <input
                  type="text"
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TagInput
                label="مهارت‌ها"
                tags={skills}
                onChange={setSkills}
                placeholder="مهارت جدید (مثلاً GMP)..."
                chipClassName="bg-sky-50 text-blue-900 border-sky-200"
                addButtonLabel="افزودن مهارت"
              />
              <TagInput
                label="زبان‌ها"
                tags={languages}
                onChange={setLanguages}
                placeholder="زبان جدید (مثلاً انگلیسی)..."
                chipClassName="bg-slate-100 text-slate-800 border-slate-200"
                addButtonLabel="افزودن زبان"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                آدرس لینکدین (اختیاری)
              </label>
              <input
                type="url"
                dir="ltr"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://www.linkedin.com/in/..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                معرفی کوتاه و سوابق
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-6 outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>

            {statusMsg && (
              <p
                className={`rounded-xl px-4 py-2.5 text-xs font-medium ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-red-50 text-red-700 ring-1 ring-red-200'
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
              ذخیره تغییرات پروفایل
            </button>
          </form>
        </section>

        {/* Right Side Executive Cards */}
        <div className="space-y-5 lg:col-span-5">
          {/* Password Change Card */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Lock className="h-4 w-4 text-blue-900" />
              تغییر رمز عبور
            </h3>
            <form onSubmit={handlePasswordChange} className="space-y-2.5" noValidate>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="رمز عبور فعلی"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="رمز عبور جدید (حداقل ۸ کاراکتر)"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="تکرار رمز عبور جدید"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
              {pwMsg && (
                <p
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-medium ${
                    pwMsg.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {pwMsg.text}
                </p>
              )}
              <button
                type="submit"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-900 text-xs font-bold text-white hover:bg-blue-900"
              >
                به‌روزرسانی رمز عبور
              </button>
            </form>
          </section>

          {/* Uploaded Documents */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              مدارک و پرونده‌های بارگذاری‌شده
            </h3>
            <FileUploadZone
              label="افزودن مدرک یا گواهی جدید"
              category="profile"
              compact
              files={currentUser.personalDocuments}
              onAddFile={(file) => orgService.addPersonalDocument(currentUser.id, file)}
              onRemoveFile={(fileId) => orgService.removePersonalDocument(currentUser.id, fileId)}
            />
          </section>

          {/* Notification Settings */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Bell className="h-4 w-4 text-amber-500" />
              تنظیمات اعلان‌ها
            </h3>
            <div className="space-y-2.5 text-xs">
              {(
                [
                  { key: 'birthdayAlerts', label: 'یادآوری تولد و سالگرد همکاری' },
                  { key: 'courseReminders', label: 'هشدار مهلت دوره‌های آموزشی الزامی' },
                  { key: 'chatSound', label: 'اعلان پیام‌های جدید در گفتگو' },
                  { key: 'calendarEmails', label: 'خلاصه جلسات و برنامه‌های تقویم' },
                ] as const
              ).map((item) => {
                const enabled = currentUser.notificationPrefs[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"
                  >
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() =>
                        orgService.updateNotificationPrefs(currentUser.id, {
                          ...currentUser.notificationPrefs,
                          [item.key]: !enabled,
                        })
                      }
                      className="h-4 w-4 accent-blue-900"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* Certificates */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Award className="h-4 w-4 text-amber-500" />
                گواهینامه‌ها
              </h3>
              <Badge tone="amber" className="tabular-nums">
                {toPersianDigits(currentUser.certificates.length)}
              </Badge>
            </div>
            {currentUser.certificates.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">
                هنوز گواهینامه‌ای ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {currentUser.certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3"
                  >
                    <div className="text-xs font-bold text-slate-900">{cert.title}</div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                      <span>{cert.issuer}</span>
                      <span>{cert.issuedAt}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
