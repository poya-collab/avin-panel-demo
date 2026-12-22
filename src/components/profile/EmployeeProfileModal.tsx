import { useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  Heart,
  Languages,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Company, Department, Employee } from '../../types';
import { orgService } from '../../services/orgService';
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
  onClose,
  onStartDirectChat,
  onStartGroupChat,
  onOpenEmployee,
}: EmployeeProfileModalProps) {
  const [newPost, setNewPost] = useState('');
  const [feedError, setFeedError] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  if (!employee) return null;

  const isOwnProfile = employee.id === currentUserId;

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

  return (
    <Modal
      isOpen={Boolean(employee)}
      onClose={onClose}
      title="پروفایل عمومی همکار"
      subtitle="اطلاعات رسمی، سوابق سازمانی و راه‌های ارتباطی"
      maxWidthClass="max-w-3xl"
    >
      {/* Hero Banner */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-24 bg-gradient-to-l from-slate-900 via-blue-900 to-sky-800 pharma-grid-bg" />
        <div className="px-5 pb-5">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <Avatar
                initials={employee.avatarInitials}
                styleIndex={employee.avatarStyle}
                photoUrl={employee.avatarPhotoUrl}
                size="xl"
                className="ring-4 ring-white"
              />
              <div className="pb-1">
                <h4 className="text-lg font-bold text-slate-900">{employee.fullName}</h4>
                <p className="text-xs font-medium text-slate-600">{employee.primaryTitle}</p>
                <span dir="ltr" className="font-mono text-[11px] font-semibold text-blue-900">
                  @{employee.handle}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={safeMailtoHref(employee.email, `پیام از پورتال گروه دارویی اوین`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Mail className="h-3.5 w-3.5 text-blue-900" />
                <span>ایمیل سازمانی</span>
              </a>
              {employee.linkedinUrl && (
                <a
                  href={employee.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-sky-800 transition hover:bg-sky-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>LinkedIn</span>
                </a>
              )}
              {!isOwnProfile && (
                <button
                  type="button"
                  onClick={() => onStartDirectChat(employee.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-900"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>چت خصوصی</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartGroupChat(employee.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold text-blue-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
              >
                <Users className="h-3.5 w-3.5" />
                <span>ایجاد گروه</span>
              </button>
            </div>
          </div>

          <p className="mt-4 text-xs leading-6 text-slate-600">{employee.bio}</p>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              داخلی {toPersianDigits(employee.phoneExt)}
              {employee.directPhone ? ` • ${employee.directPhone}` : ''}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {employee.officeLocation}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              شروع: {toPersianDigits(employee.joinDate)}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Briefcase className="h-3.5 w-3.5 text-slate-400" />
              سابقه: {toPersianDigits(employee.daysAtCompany)} روز
            </span>
          </div>

          {/* Skills, Languages & Direct Manager */}
          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 text-[10px] font-bold text-slate-400">مهارت‌ها و تخصص‌ها</div>
              <div className="flex flex-wrap gap-1">
                {employee.skills.map((skill) => (
                  <Badge key={skill} tone="ice">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold text-slate-400">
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
              <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold text-slate-400">
                <UserCheck className="h-3 w-3" />
                مدیر مستقیم
              </div>
              {manager ? (
                <button
                  type="button"
                  onClick={() => onOpenEmployee?.(manager.id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 transition hover:border-blue-200 hover:bg-sky-50"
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

      {/* Role History */}
      {employee.roleHistory.length > 0 && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
          <h5 className="mb-2 text-xs font-bold text-slate-900">تاریخچه سمت‌ها و پروژه‌ها</h5>
          <div className="space-y-1.5">
            {employee.roleHistory.map((hist, i) => (
              <div
                key={`${hist.roleTitle}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-bold text-slate-800">
                  {hist.roleTitle} —{' '}
                  <span className="font-medium text-slate-600">{hist.companyName}</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">{hist.period}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Company Memberships */}
      <div className="mt-5">
        <h5 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Building2 className="h-4 w-4 text-blue-900" />
          <span>حوزه فعالیت در شرکت‌های تابعه (تک‌رکورد یکپارچه)</span>
        </h5>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {employee.memberships.map((m, idx) => {
            const company = companies.find((c) => c.id === m.companyId);
            const dept = departments.find((d) => d.id === m.departmentId);
            return (
              <div
                key={`${m.companyId}-${m.departmentId}-${idx}`}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{company?.nameFa}</span>
                  <Badge tone={m.isPrimary ? 'blue' : 'ice'}>
                    {m.isPrimary ? 'فعالیت اصلی' : 'فعالیت همزمان'}
                  </Badge>
                </div>
                <div className="mt-1 text-xs font-medium text-blue-900">
                  {m.roleTitle} — {dept?.name}
                </div>
                {m.activityNote && (
                  <p className="mt-1 text-[11px] text-slate-500">{m.activityNote}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Official Job Description */}
      <div className="mt-5 rounded-2xl border border-sky-200/70 bg-sky-50/60 p-4">
        <h5 className="mb-1.5 text-sm font-bold text-slate-900">شرح شغل رسمی</h5>
        <p className="text-xs leading-6 text-slate-700">{employee.officialJobDescription}</p>
      </div>

      {/* Achievements */}
      {employee.achievements.length > 0 && (
        <div className="mt-5">
          <h5 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Award className="h-4 w-4 text-amber-500" />
            <span>دستاوردها و تقدیرها</span>
          </h5>
          <ul className="space-y-1.5">
            {employee.achievements.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 rounded-xl border border-slate-100 bg-white px-3.5 py-2 text-xs text-slate-700"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Lightweight internal feed */}
      <div className="mt-6 border-t border-slate-100 pt-5">
        <h5 className="mb-3 text-sm font-bold text-slate-900">یادداشت‌ها و تعاملات داخلی</h5>
        <div className="mb-4 flex gap-2">
          <input
            type="text"
            value={newPost}
            onChange={(e) => setNewPost(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handlePublishPost();
            }}
            placeholder={`پیام قدردانی یا یادداشتی برای ${employee.fullName} بنویسید...`}
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs outline-none focus:border-blue-900 focus:bg-white"
          />
          <button
            type="button"
            onClick={handlePublishPost}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-blue-900"
          >
            <Send className="h-3.5 w-3.5" />
            <span>انتشار</span>
          </button>
        </div>
        {feedError && (
          <p className="mb-3 rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800">
            {feedError}
          </p>
        )}

        <div className="space-y-3">
          {employee.posts.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-xs text-slate-400">
              هنوز یادداشتی در این صفحه منتشر نشده است.
            </p>
          ) : (
            employee.posts.map((post) => {
              const author = employees.find((e) => e.id === post.authorId);
              return (
                <div key={post.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar
                      initials={author?.avatarInitials ?? 'هم'}
                      colorClass={author?.avatarColor}
                      size="sm"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">{author?.fullName}</div>
                      <div className="text-[11px] text-slate-400">{post.createdAt}</div>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs leading-6 text-slate-700">{post.content}</p>
                  <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => orgService.togglePostLike(employee.id, post.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold transition ${
                        post.likedByMe ? 'text-rose-600' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${post.likedByMe ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{toPersianDigits(post.likes)}</span>
                    </button>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {toPersianDigits(post.comments.length)} دیدگاه
                    </span>
                  </div>

                  {post.comments.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                      {post.comments.map((c) => {
                        const cAuthor = employees.find((e) => e.id === c.authorId);
                        return (
                          <div key={c.id} className="text-xs">
                            <span className="font-bold text-slate-800">{cAuthor?.fullName}: </span>
                            <span className="text-slate-600">{c.text}</span>
                            <span className="mr-2 text-[10px] text-slate-400">{c.createdAt}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-2.5 flex gap-2">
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
                      className="h-8 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddComment(post.id)}
                      className="rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200"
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
    </Modal>
  );
}
