import { useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Cake,
  Calendar,
  ExternalLink,
  GraduationCap,
  Heart,
  Languages,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Company, Department, Employee, UserRole } from '../../types';
import { computeTenureDays, orgService } from '../../services/orgService';
import { ROLE_LABELS } from '../../utils/permissions';
import { formatIsoToJalaliDisplay, JALALI_MONTH_NAMES } from '../../utils/jalali';
import { safeMailtoHref, toPersianDigits } from '../../utils/persian';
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
  onClose: () => void;
  onStartDirectChat: (employeeId: string) => void;
  onStartGroupChat: (employeeId: string) => void;
  onOpenEmployee?: (employeeId: string) => void;
}

export function EmployeeProfileModal({
  employee,
  companies,
  departments,
  employees,
  currentUserId,
  activeRole,
  onClose,
  onStartDirectChat,
  onStartGroupChat,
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
  const customFieldEntries = Object.entries(employee.customFields ?? {}).filter(
    ([, v]) => v != null && String(v).trim() !== '',
  );

  return (
    <Modal
      isOpen={Boolean(employee)}
      onClose={onClose}
      title="پروفایل عمومی همکار"
      subtitle="اطلاعات رسمی، سوابق سازمانی و راه‌های ارتباطی"
      maxWidthClass="max-w-4xl"
    >
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Hero Banner */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="h-20 bg-gradient-to-l from-slate-900 via-blue-900 to-sky-800 pharma-grid-bg" />
            <div className="px-4 pb-4">
              <div className="-mt-9 flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-end gap-3">
                  <Avatar
                    initials={employee.avatarInitials}
                    styleIndex={employee.avatarStyle}
                    photoUrl={employee.avatarPhotoUrl}
                    size="xl"
                    className="ring-4 ring-white"
                  />
                  <div className="pb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900 sm:text-lg">
                        {employee.fullName}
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
                    <p className="text-xs font-medium text-slate-600">{employee.primaryTitle}</p>
                    <span dir="ltr" className="font-mono text-[11px] font-semibold text-blue-900">
                      @{employee.handle}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={safeMailtoHref(employee.email, `پیام از پورتال گروه دارویی اوین`)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Mail className="h-3.5 w-3.5 text-blue-900" />
                    <span>ایمیل</span>
                  </a>
                  {employee.linkedinUrl && (
                    <a
                      href={employee.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {!isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => onStartDirectChat(employee.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-900"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>چت خصوصی</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartGroupChat(employee.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>ایجاد گروه</span>
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs leading-6 text-slate-600">{employee.bio}</p>

              {canEditRole && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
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
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-900"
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
                    className="h-8 rounded-lg bg-slate-900 px-3 text-[11px] font-bold text-white transition hover:bg-blue-900 disabled:opacity-40"
                  >
                    ذخیره
                  </button>
                  {roleFeedback && (
                    <span
                      className={`text-[11px] font-semibold ${
                        roleFeedback.ok ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {roleFeedback.text}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-600">
                {(employee.phoneExt || employee.directPhone) && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {employee.phoneExt ? `داخلی ${toPersianDigits(employee.phoneExt)}` : ''}
                    {employee.phoneExt && employee.directPhone ? ' • ' : ''}
                    {employee.directPhone ? toPersianDigits(employee.directPhone) : ''}
                  </span>
                )}
                {employee.mobilePhone && (
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{toPersianDigits(employee.mobilePhone)}</span>
                  </span>
                )}
                {employee.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span dir="ltr" className="font-mono text-[10px]">
                      {employee.email}
                    </span>
                  </span>
                )}
                {employee.educationLevel && (
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                    {employee.educationLevel}
                  </span>
                )}
                {birthDisplay && (
                  <span className="inline-flex items-center gap-1">
                    <Cake className="h-3.5 w-3.5 text-slate-400" />
                    تولد: {birthDisplay}
                  </span>
                )}
                {employee.officeLocation && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {employee.officeLocation}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  شروع: {formatIsoToJalaliDisplay(employee.joinDate)}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  سابقه: {toPersianDigits(tenureDays)} روز
                </span>
              </div>

              <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <div>
                  <div className="mb-1 text-[10px] font-bold text-slate-400">مهارت‌ها</div>
                  <div className="flex flex-wrap gap-1">
                    {employee.skills.map((skill) => (
                      <Badge key={skill} tone="ice">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-slate-400">
                    <Languages className="h-3 w-3" />
                    زبان‌ها
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {employee.languages.map((lang) => (
                      <Badge key={lang} tone="slate">
                        {lang}
                      </Badge>
                    ))}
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-800 transition hover:border-blue-200 hover:bg-sky-50"
                    >
                      <Avatar
                        initials={manager.avatarInitials}
                        styleIndex={manager.avatarStyle}
                        photoUrl={manager.avatarPhotoUrl}
                        size="xs"
                      />
                      <span>{manager.fullName}</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">هیئت‌مدیره گروه</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Company Memberships */}
          <div>
            <h5 className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-900">
              <Building2 className="h-4 w-4 text-blue-900" />
              <span>حوزه فعالیت در شرکت‌های تابعه</span>
            </h5>
            <div className="grid gap-2 sm:grid-cols-2">
              {employee.memberships.map((m, idx) => {
                const company = companies.find((c) => c.id === m.companyId);
                const dept = departments.find((d) => d.id === m.departmentId);
                return (
                  <div
                    key={`${m.companyId}-${m.departmentId}-${idx}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{company?.nameFa}</span>
                      <Badge tone={m.isPrimary ? 'blue' : 'ice'}>
                        {m.isPrimary ? 'اصلی' : 'همزمان'}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-blue-900">
                      {m.roleTitle} — {dept?.name}
                    </div>
                    {m.activityNote && (
                      <p className="mt-0.5 text-[10px] text-slate-500">{m.activityNote}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Official Job Description */}
          <div className="rounded-2xl border border-sky-200/70 bg-sky-50/60 p-3.5">
            <h5 className="mb-1 text-xs font-bold text-slate-900">شرح شغل رسمی</h5>
            <p className="text-xs leading-6 text-slate-700">{employee.officialJobDescription}</p>
          </div>

          {/* Dynamic Imported Custom Fields */}
          {customFieldEntries.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <h5 className="mb-2 text-xs font-bold text-slate-900">
                سایر اطلاعات پرونده (ورود اکسل)
              </h5>
              <div className="grid gap-2 sm:grid-cols-2">
                {customFieldEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2"
                  >
                    <div className="text-[10px] font-semibold text-slate-400">{key}</div>
                    <div className="mt-0.5 text-xs font-bold text-slate-800">
                      {toPersianDigits(value)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          {/* Role History */}
          {employee.roleHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <h5 className="mb-2 text-xs font-bold text-slate-900">تاریخچه سمت‌ها و پروژه‌ها</h5>
              <div className="space-y-1.5">
                {employee.roleHistory.map((hist, i) => (
                  <div
                    key={`${hist.roleTitle}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px]"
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
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <h5 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Award className="h-4 w-4 text-amber-500" />
                <span>دستاوردها و تقدیرها</span>
              </h5>
              <ul className="space-y-1.5">
                {employee.achievements.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-700"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Lightweight internal feed */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
            <h5 className="mb-2.5 text-xs font-bold text-slate-900">یادداشت‌ها و تعاملات داخلی</h5>
            <div className="mb-3 flex gap-1.5">
              <input
                type="text"
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handlePublishPost();
                }}
                placeholder={`یادداشت برای ${employee.fullName}...`}
                className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-900"
              />
              <button
                type="button"
                onClick={handlePublishPost}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-blue-900"
              >
                <Send className="h-3.5 w-3.5" />
                <span>انتشار</span>
              </button>
            </div>
            {feedError && (
              <p className="mb-2 rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-800">
                {feedError}
              </p>
            )}

            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {employee.posts.length === 0 ? (
                <p className="rounded-xl bg-white px-4 py-5 text-center text-xs text-slate-400">
                  هنوز یادداشتی در این صفحه منتشر نشده است.
                </p>
              ) : (
                employee.posts.map((post) => {
                  const author = employees.find((e) => e.id === post.authorId);
                  return (
                    <div key={post.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                      <div className="flex items-center gap-2">
                        <Avatar
                          initials={author?.avatarInitials ?? 'هم'}
                          styleIndex={author?.avatarStyle}
                          photoUrl={author?.avatarPhotoUrl}
                          size="xs"
                        />
                        <div>
                          <div className="text-[11px] font-bold text-slate-900">
                            {author?.fullName}
                          </div>
                          <div className="text-[10px] text-slate-400">{post.createdAt}</div>
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-slate-700">{post.content}</p>
                      <div className="mt-2 flex items-center gap-4 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => orgService.togglePostLike(employee.id, post.id)}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold transition ${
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
                        <div className="mt-2 space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                          {post.comments.map((c) => {
                            const cAuthor = employees.find((e) => e.id === c.authorId);
                            return (
                              <div key={c.id} className="text-[11px]">
                                <span className="font-bold text-slate-800">
                                  {cAuthor?.fullName}:{' '}
                                </span>
                                <span className="text-slate-600">{c.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-2 flex gap-1.5">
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
                          className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] outline-none focus:border-blue-900 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddComment(post.id)}
                          className="rounded-lg bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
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
