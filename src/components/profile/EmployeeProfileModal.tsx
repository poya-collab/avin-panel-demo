import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  ExternalLink,
  Heart,
  Languages,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Company, Department, Employee, UserRole } from '../../types';
import { computeTenureDays, orgService } from '../../services/orgService';
import { formatIsoToJalaliDisplay, JALALI_MONTH_NAMES } from '../../utils/jalali';
import { ROLE_LABELS } from '../../utils/permissions';
import { safeMailtoHref, toPersianDigits } from '../../utils/persian';
import { normalizePersianName } from '../../utils/textNormalize';
import { Tooltip } from '../common/Tooltip';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface EmployeeProfileModalProps {
  employee: Employee | null;
  companies: Company[];
  departments: Department[];
  employees: Employee[];
  currentUserId: string;
  activeRole?: UserRole;
  canEditMemberships?: boolean;
  onClose: () => void;
  onStartDirectChat: (employeeId: string) => void;
  onStartGroupChat: (employeeId: string) => void;
  onAddCompanyMembership?: (employeeId: string) => void;
  onOpenEmployee?: (employeeId: string) => void;
}

export function EmployeeProfileModal({
  employee,
  companies,
  departments,
  employees,
  currentUserId,
  activeRole,
  canEditMemberships = false,
  onClose,
  onStartDirectChat,
  onStartGroupChat,
  onAddCompanyMembership,
  onOpenEmployee,
}: EmployeeProfileModalProps) {
  const [newPost, setNewPost] = useState('');
  const [feedError, setFeedError] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [roleDraft, setRoleDraft] = useState<UserRole>(employee?.systemRole ?? 'employee');
  const [roleFeedback, setRoleFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setNewPost('');
    setFeedError('');
    setCommentDrafts({});
    setRoleDraft(employee?.systemRole ?? 'employee');
    setRoleFeedback(null);
  }, [employee?.id, employee?.systemRole]);

  if (!employee) return null;

  const displayName = normalizePersianName(employee.fullName);
  const hasEmail = Boolean(employee.email && employee.email.trim() !== '');
  const isOwnProfile = employee.id === currentUserId;
  const adminCount = employees.filter((e) => e.systemRole === 'admin').length;
  const isLastAdmin = employee.systemRole === 'admin' && adminCount <= 1;
  const canEditRole = activeRole === 'admin' && !isLastAdmin;

  const handleSaveRole = () => {
    if (!activeRole) return;
    try {
      orgService.updateEmployeeRole(employee.id, roleDraft, activeRole);
      setRoleFeedback({
        ok: true,
        text: `سطح دسترسی به «${ROLE_LABELS[roleDraft]}» تغییر یافت.`,
      });
    } catch (err) {
      setRoleFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'خطا در تغییر سطح دسترسی.',
      });
    }
  };

  const handlePublishPost = () => {
    try {
      orgService.addProfilePost(employee.id, currentUserId, newPost);
      setNewPost('');
      setFeedError('');
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'متن یادداشت نامعتبر است.');
    }
  };

  const handleAddComment = (postId: string) => {
    const txt = commentDrafts[postId] ?? '';
    try {
      orgService.addPostComment(employee.id, postId, currentUserId, txt);
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setFeedError('');
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'متن دیدگاه نامعتبر است.');
    }
  };

  const manager = employee.managerId
    ? employees.find((e) => e.id === employee.managerId)
    : undefined;

  const tenureDays = computeTenureDays(employee.joinDate);
  const birthDisplay = (() => {
    const rawCustom = employee.customFields?.['تاریخ تولد']?.trim();
    if (rawCustom) return toPersianDigits(rawCustom);
    const md = employee.birthMonthDay?.trim();
    if (!md) return '';
    const match = md.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (!match) return toPersianDigits(md);
    const mIdx = Number(match[1]) - 1;
    const day = Number(match[2]);
    if (mIdx >= 0 && mIdx < 12 && day >= 1 && day <= 31) {
      return `${toPersianDigits(day)} ${JALALI_MONTH_NAMES[mIdx]}`;
    }
    return toPersianDigits(md);
  })();

  const PUBLIC_CUSTOM_FIELD_ALLOWLIST = new Set([
    'شماره پرسنلی',
    'مدرک تحصیلی',
    'واحد سازمانی (خام)',
  ]);
  const canViewAllCustomFields = isOwnProfile || canEditMemberships;
  const customFieldEntries = Object.entries(employee.customFields ?? {}).filter(([k, v]) => {
    const cleanKey = k.trim().toLowerCase();
    if (cleanKey === 'ردیف' || cleanKey === 'شماره ردیف' || cleanKey === 'row') return false;
    if (v == null || String(v).trim() === '') return false;
    if (!canViewAllCustomFields && !PUBLIC_CUSTOM_FIELD_ALLOWLIST.has(k.trim())) return false;
    return true;
  });

  const extDisplay = [
    employee.phoneExt?.trim() ? toPersianDigits(employee.phoneExt.trim()) : '',
    employee.directPhone?.trim() ? toPersianDigits(employee.directPhone.trim()) : '',
  ]
    .filter(Boolean)
    .join(' • ');

  const contactItems: Array<{ label: string; value: string; ltr?: boolean; mono?: boolean }> = [
    {
      label: 'تلفن همراه',
      value: employee.mobilePhone?.trim() ? toPersianDigits(employee.mobilePhone.trim()) : '',
      ltr: true,
    },
    {
      label: 'ایمیل سازمانی',
      value: employee.email?.trim() ?? '',
      ltr: true,
      mono: true,
    },
    {
      label: 'داخلی',
      value: extDisplay,
    },
    {
      label: 'مدرک تحصیلی',
      value: employee.educationLevel ?? '',
    },
    {
      label: 'تاریخ تولد',
      value: birthDisplay,
    },
    {
      label: 'شروع همکاری',
      value: employee.joinDate ? formatIsoToJalaliDisplay(employee.joinDate) : '',
    },
    {
      label: 'سابقه',
      value: `${toPersianDigits(tenureDays)} روز`,
    },
  ];

  return (
    <Modal
      isOpen={Boolean(employee)}
      onClose={onClose}
      title="پروفایل عمومی همکار"
      subtitle="اطلاعات رسمی، سوابق سازمانی و راه‌های ارتباطی"
      maxWidthClass="max-w-5xl"
    >
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left / Primary Column */}
        <div className="space-y-2.5 lg:col-span-7">
          {/* Compact Identity Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="h-11 bg-gradient-to-l from-slate-900 via-blue-900 to-sky-800 pharma-grid-bg" />
            <div className="px-3.5 pb-3">
              <div className="-mt-7 flex flex-wrap items-end justify-between gap-2">
                <div className="flex items-end gap-2.5">
                  <Avatar
                    initials={employee.avatarInitials}
                    styleIndex={employee.avatarStyle}
                    photoUrl={employee.avatarPhotoUrl}
                    size="lg"
                    className="ring-4 ring-white"
                  />
                  <div className="pb-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-bold text-slate-900 sm:text-base">
                        {displayName}
                      </h4>
                      <Badge
                        tone={
                          employee.systemRole === 'admin'
                            ? 'navy'
                            : employee.systemRole === 'hr'
                              ? 'sage'
                              : employee.systemRole === 'manager'
                                ? 'amber'
                                : 'slate'
                        }
                      >
                        {ROLE_LABELS[employee.systemRole]}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                      <span className="font-medium">{employee.primaryTitle}</span>
                      <span dir="ltr" className="font-mono text-[10px] font-semibold text-blue-900">
                        @{employee.handle}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {hasEmail ? (
                    <a
                      href={safeMailtoHref(employee.email, 'پیام از پورتال گروه دارویی اوین')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Mail className="h-3.5 w-3.5 text-blue-900" />
                      <span>ایمیل</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title="ایمیل سازمانی ثبت نشده است"
                      className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-400"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>ایمیل</span>
                    </button>
                  )}
                  {employee.linkedinUrl && (
                    <a
                      href={employee.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {!isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => onStartDirectChat(employee.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-blue-900"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>چت خصوصی</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartGroupChat(employee.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-blue-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>ایجاد گروه</span>
                  </button>
                </div>
              </div>

              {employee.bio && (
                <p className="mt-2 text-[11px] leading-5 text-slate-600">{employee.bio}</p>
              )}

              {canEditRole && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-slate-700">
                    تغییر سطح دسترسی:
                  </span>
                  <select
                    value={roleDraft}
                    onChange={(e) => {
                      setRoleDraft(e.target.value as UserRole);
                      setRoleFeedback(null);
                    }}
                    aria-label="تغییر سطح دسترسی همکار"
                    className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-800 outline-none focus:border-blue-900"
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={roleDraft === employee.systemRole}
                    onClick={handleSaveRole}
                    className="h-7 rounded-lg bg-slate-900 px-2.5 text-[11px] font-bold text-white transition hover:bg-blue-900 disabled:opacity-40"
                  >
                    ذخیره
                  </button>
                  {roleFeedback && (
                    <span
                      className={`text-[10px] font-semibold ${
                        roleFeedback.ok ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {roleFeedback.text}
                    </span>
                  )}
                </div>
              )}

              {/* Labelled Key-Value Contact Grid */}
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                {contactItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5"
                  >
                    <div className="text-[10px] font-medium text-slate-500">{item.label}</div>
                    {item.value ? (
                      <div
                        dir={item.ltr ? 'ltr' : undefined}
                        className={`mt-0.5 truncate text-[11px] font-bold text-slate-900 ${
                          item.mono
                            ? 'text-right font-mono text-[10px]'
                            : item.ltr
                              ? 'text-right tabular-nums'
                              : ''
                        }`}
                        title={item.value}
                      >
                        {item.value}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] font-medium text-slate-400">ثبت نشده</div>
                    )}
                  </div>
                ))}
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5">
                  <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                    <MapPin className="h-2.5 w-2.5" />
                    <span>موقعیت دفتر</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-bold text-slate-900">
                    {employee.officeLocation?.trim() ? (
                      employee.officeLocation
                    ) : (
                      <span className="font-medium text-slate-400">ثبت نشده</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Skills / Languages / Direct Manager */}
              <div className="mt-2.5 grid gap-2 border-t border-slate-100 pt-2 sm:grid-cols-3">
                <div>
                  <div className="mb-1 text-[10px] font-bold text-slate-400">مهارت‌ها</div>
                  <div className="flex flex-wrap gap-1">
                    {employee.skills.length > 0 ? (
                      employee.skills.map((skill) => (
                        <Badge key={skill} tone="ice">
                          {skill}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400">ثبت نشده</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-slate-400">
                    <Languages className="h-3 w-3" />
                    زبان‌ها
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {employee.languages.length > 0 ? (
                      employee.languages.map((lang) => (
                        <Badge key={lang} tone="slate">
                          {lang}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400">ثبت نشده</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-slate-400">
                    <UserCheck className="h-3 w-3" />
                    مدیر مستقیم
                  </div>
                  {manager ? (
                    <button
                      type="button"
                      onClick={() => onOpenEmployee?.(manager.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-800 transition hover:border-blue-200 hover:bg-sky-50"
                    >
                      <Avatar
                        initials={manager.avatarInitials}
                        styleIndex={manager.avatarStyle}
                        photoUrl={manager.avatarPhotoUrl}
                        size="xs"
                      />
                      <span>{normalizePersianName(manager.fullName)}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">هیئت‌مدیره گروه</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Company Memberships */}
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <h5 className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
                <Building2 className="h-3.5 w-3.5 text-blue-900" />
                <span>حوزه فعالیت در شرکت‌های تابعه</span>
              </h5>
              {canEditMemberships && onAddCompanyMembership && (
                <Tooltip text="افزودن عضویت همکار در یک شرکت تابعه دیگر" align="end">
                  <button
                    type="button"
                    onClick={() => onAddCompanyMembership(employee.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[10px] font-bold text-blue-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
                  >
                    <Plus className="h-3 w-3" />
                    <span>افزودن شرکت</span>
                  </button>
                </Tooltip>
              )}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {employee.memberships.map((m, idx) => {
                const company = companies.find((c) => c.id === m.companyId);
                const dept = departments.find((d) => d.id === m.departmentId);
                return (
                  <div
                    key={`${m.companyId}-${m.departmentId}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-900">
                        {company?.nameFa}
                      </span>
                      <Badge tone={m.isPrimary ? 'blue' : 'ice'}>
                        {m.isPrimary ? 'اصلی' : 'همزمان'}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-[10px] font-medium text-blue-900">
                      {m.roleTitle} — {dept?.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Official Job Description */}
          <div className="rounded-2xl border border-sky-200/70 bg-sky-50/60 px-3 py-2">
            <h5 className="mb-0.5 text-[11px] font-bold text-slate-900">شرح شغل رسمی</h5>
            <p className="text-[11px] leading-5 text-slate-700">
              {employee.officialJobDescription}
            </p>
          </div>

          {/* Dynamic Imported Custom Fields */}
          {customFieldEntries.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
              <h5 className="mb-1.5 text-[11px] font-bold text-slate-900">سایر اطلاعات همکار</h5>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {customFieldEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5"
                  >
                    <div className="truncate text-[10px] font-medium text-slate-500">{key}</div>
                    <div className="mt-0.5 truncate text-[11px] font-bold text-slate-800">
                      {toPersianDigits(value)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right / Secondary Column */}
        <div className="space-y-2.5 lg:col-span-5">
          {/* Role History */}
          {employee.roleHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
              <h5 className="mb-1.5 text-[11px] font-bold text-slate-900">
                تاریخچه سمت‌ها و پروژه‌ها
              </h5>
              <div className="space-y-1">
                {employee.roleHistory.map((hist, i) => (
                  <div
                    key={`${hist.roleTitle}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-bold text-slate-800">
                      {hist.roleTitle} —{' '}
                      <span className="font-medium text-slate-600">{hist.companyName}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 tabular-nums">{hist.period}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Achievements */}
          {employee.achievements.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
              <h5 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
                <Award className="h-3.5 w-3.5 text-amber-500" />
                <span>دستاوردها و تقدیرها</span>
              </h5>
              <ul className="space-y-1">
                {employee.achievements.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1 text-[11px] text-slate-700"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Lightweight internal feed */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-2.5">
            <h5 className="mb-2 text-[11px] font-bold text-slate-900">
              یادداشت‌ها و تعاملات داخلی
            </h5>
            <div className="mb-2 flex gap-1.5">
              <input
                type="text"
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handlePublishPost();
                }}
                placeholder={`یادداشت برای ${displayName}...`}
                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] outline-none focus:border-blue-900"
              />
              <button
                type="button"
                onClick={handlePublishPost}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-900"
              >
                <Send className="h-3 w-3" />
                <span>انتشار</span>
              </button>
            </div>
            {feedError && (
              <p className="mb-2 rounded-lg bg-orange-50 px-2.5 py-1 text-[10px] font-medium text-orange-800">
                {feedError}
              </p>
            )}

            <div className="max-h-56 space-y-2 overflow-y-auto">
              {employee.posts.length === 0 ? (
                <p className="rounded-lg bg-white px-3 py-3 text-center text-[11px] text-slate-400">
                  هنوز یادداشتی در این صفحه منتشر نشده است.
                </p>
              ) : (
                employee.posts.map((post) => {
                  const author = employees.find((e) => e.id === post.authorId);
                  return (
                    <div
                      key={post.id}
                      className="rounded-xl border border-slate-200 bg-white p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Avatar
                          initials={author?.avatarInitials ?? 'هم'}
                          styleIndex={author?.avatarStyle}
                          photoUrl={author?.avatarPhotoUrl}
                          size="xs"
                        />
                        <div>
                          <div className="text-[11px] font-bold text-slate-900">
                            {author ? normalizePersianName(author.fullName) : ''}
                          </div>
                          <div className="text-[10px] text-slate-400">{post.createdAt}</div>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-5 text-slate-700">{post.content}</p>
                      <div className="mt-1.5 flex items-center gap-4 border-t border-slate-100 pt-1.5">
                        <button
                          type="button"
                          onClick={() => orgService.togglePostLike(employee.id, post.id)}
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold transition ${
                            post.likedByMe ? 'text-rose-600' : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <Heart className={`h-3 w-3 ${post.likedByMe ? 'fill-current' : ''}`} />
                          <span className="tabular-nums">{toPersianDigits(post.likes)}</span>
                        </button>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {toPersianDigits(post.comments.length)} دیدگاه
                        </span>
                      </div>

                      {post.comments.length > 0 && (
                        <div className="mt-1.5 space-y-1 rounded-lg bg-slate-50 p-2">
                          {post.comments.map((c) => {
                            const cAuthor = employees.find((e) => e.id === c.authorId);
                            return (
                              <div key={c.id} className="text-[10px]">
                                <span className="font-bold text-slate-800">
                                  {cAuthor ? normalizePersianName(cAuthor.fullName) : ''}:{' '}
                                </span>
                                <span className="text-slate-600">{c.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddComment(post.id);
                          }}
                          placeholder="ثبت دیدگاه..."
                          className="h-7 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] outline-none focus:border-blue-900 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddComment(post.id)}
                          className="rounded-lg bg-slate-100 px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          ارسال
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
