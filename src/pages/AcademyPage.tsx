import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileCheck2,
  Lock,
  Pin,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  Candidate,
  CandidateStatus,
  Course,
  CourseCategory,
  PortalDatabase,
  SopDocument,
  UserRole,
} from '../types';
import { academyService } from '../services/academyService';
import { canAccessResumeBank, canViewRestrictedCourses, hasPermission } from '../utils/permissions';
import { formatDurationFa, formatNumberFa, toPersianDigits } from '../utils/persian';
import { courseSchema, sopSchema, type CourseInput, type SopInput } from '../utils/schemas';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

interface AcademyPageProps {
  db: PortalDatabase;
  currentUserId: string;
  activeRole: UserRole;
}

const COURSE_CATEGORIES: Array<{ id: CourseCategory | 'all'; label: string }> = [
  { id: 'all', label: 'همه دوره‌ها' },
  { id: 'probation', label: 'بدو استخدام (الزامی)' },
  { id: 'general', label: 'آموزش‌های عمومی' },
  { id: 'department', label: 'تخصصی دپارتمان‌ها' },
  { id: 'finance_matrix', label: 'ماتریس واحد مالی' },
];

const CANDIDATE_STATUS_META: Record<
  CandidateStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  accepted: {
    label: 'پذیرفته‌شده',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  rejected: {
    label: 'ردشده',
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    dotClass: 'bg-red-500',
  },
  interviewing: {
    label: 'در حال مصاحبه',
    badgeClass: 'bg-blue-50 text-blue-900 border-blue-200',
    dotClass: 'bg-blue-700',
  },
};

export function AcademyPage({ db, currentUserId, activeRole }: AcademyPageProps) {
  const [activeTab, setActiveTab] = useState<'courses' | 'sops' | 'resumes'>('courses');
  const canManage = hasPermission(activeRole, 'academy:manage');
  const canViewResumes = canAccessResumeBank(activeRole);
  const canViewRestricted = canViewRestrictedCourses(activeRole);

  // Redirect cleanly away from restricted Resume Bank when role loses permission
  useEffect(() => {
    if (activeTab === 'resumes' && !canViewResumes) {
      setActiveTab('courses');
    }
  }, [activeTab, canViewResumes]);

  // Courses state
  const [courseCat, setCourseCat] = useState<CourseCategory | 'all'>('all');
  const [courseSort, setCourseSort] = useState<'date' | 'views'>('date');
  const [courseQuery, setCourseQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseForm, setCourseForm] = useState<CourseInput>({
    title: '',
    description: '',
    category: 'general',
    departmentTag: 'عمومی',
    instructor: '',
    durationMinutes: 60,
    level: 'مقدماتی',
    isMandatory: false,
    isRestricted: false,
  });
  const [courseError, setCourseError] = useState('');

  // SOPs state
  const [sopQuery, setSopQuery] = useState('');
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [editingSopId, setEditingSopId] = useState<string | null>(null);
  const [sopForm, setSopForm] = useState<SopInput>({
    code: '',
    title: '',
    category: 'SOP تضمین کیفیت',
    version: 'Rev 01',
    approvalDate: '۱۴۰۵/۱۰/۰۱',
    ownerDepartment: 'تضمین کیفیت',
    ownerName: '',
    status: 'مصوب',
    isPinned: false,
    summary: '',
    fileSizeLabel: '۲۵۰ KB',
  });
  const [sopError, setSopError] = useState('');

  // Resume Bank state
  const [resumeFilter, setResumeFilter] = useState<CandidateStatus | 'all'>('all');
  const [resumeQuery, setResumeQuery] = useState('');
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [candStatusDraft, setCandStatusDraft] = useState<CandidateStatus>('interviewing');
  const [candNotesDraft, setCandNotesDraft] = useState('');
  const [candError, setCandError] = useState('');

  const filteredCourses = useMemo(() => {
    const q = courseQuery.trim().toLowerCase();
    return [...db.courses]
      .filter((c) => {
        if (courseCat !== 'all' && c.category !== courseCat) return false;
        if (q && !`${c.title} ${c.departmentTag} ${c.instructor}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        courseSort === 'views'
          ? b.viewCount - a.viewCount
          : b.publishedDate.localeCompare(a.publishedDate),
      );
  }, [db.courses, courseCat, courseQuery, courseSort]);

  const filteredSops = useMemo(() => {
    const q = sopQuery.trim().toLowerCase();
    return [...db.sops]
      .filter((s) =>
        q
          ? `${s.code} ${s.title} ${s.ownerDepartment} ${s.category}`.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  }, [db.sops, sopQuery]);

  const filteredCandidates = useMemo(() => {
    const q = resumeQuery.trim().toLowerCase();
    return db.candidates.filter((c) => {
      if (resumeFilter !== 'all' && c.status !== resumeFilter) return false;
      if (q && !`${c.fullName} ${c.targetRole} ${c.departmentName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.candidates, resumeFilter, resumeQuery]);

  const liveSelectedCourse = selectedCourse
    ? (db.courses.find((c) => c.id === selectedCourse.id) ?? selectedCourse)
    : null;

  const openCourseDetail = (course: Course) => {
    if (course.isRestricted && !canViewRestricted) {
      return;
    }
    academyService.incrementCourseView(course.id);
    setSelectedCourse(course);
  };

  const openAddCourse = () => {
    setEditingCourseId(null);
    setCourseForm({
      title: '',
      description: '',
      category: 'general',
      departmentTag: 'عمومی',
      instructor: 'الهام نوری',
      durationMinutes: 90,
      level: 'مقدماتی',
      isMandatory: false,
      isRestricted: false,
    });
    setCourseError('');
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: Course) => {
    setEditingCourseId(c.id);
    setCourseForm({
      title: c.title,
      description: c.description,
      category: c.category,
      departmentTag: c.departmentTag,
      instructor: c.instructor,
      durationMinutes: c.durationMinutes,
      level: c.level,
      isMandatory: c.isMandatory,
      isRestricted: c.isRestricted,
    });
    setCourseError('');
    setCourseModalOpen(true);
  };

  const handleCourseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = courseSchema.safeParse(courseForm);
    if (!parsed.success) {
      setCourseError(parsed.error.issues[0]?.message ?? 'اطلاعات دوره نامعتبر است');
      return;
    }
    if (editingCourseId) {
      academyService.updateCourse(editingCourseId, parsed.data);
    } else {
      academyService.addCourse(parsed.data);
    }
    setCourseModalOpen(false);
  };

  const openAddSop = () => {
    setEditingSopId(null);
    setSopForm({
      code: 'QA-SOP-031',
      title: '',
      category: 'SOP تضمین کیفیت',
      version: 'Rev 01',
      approvalDate: '۱۴۰۵/۱۰/۰۱',
      ownerDepartment: 'تضمین کیفیت',
      ownerName: 'سارا کاظمی',
      status: 'مصوب',
      isPinned: false,
      summary: '',
      fileSizeLabel: '۳۱۰ KB',
    });
    setSopError('');
    setSopModalOpen(true);
  };

  const openEditSop = (s: SopDocument) => {
    setEditingSopId(s.id);
    setSopForm({
      code: s.code,
      title: s.title,
      category: s.category,
      version: s.version,
      approvalDate: s.approvalDate,
      ownerDepartment: s.ownerDepartment,
      ownerName: s.ownerName,
      status: s.status,
      isPinned: s.isPinned,
      summary: s.summary,
      fileSizeLabel: s.fileSizeLabel,
    });
    setSopError('');
    setSopModalOpen(true);
  };

  const handleSopSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = sopSchema.safeParse(sopForm);
    if (!parsed.success) {
      setSopError(parsed.error.issues[0]?.message ?? 'اطلاعات مدرک نامعتبر است');
      return;
    }
    if (editingSopId) {
      academyService.updateSop(editingSopId, parsed.data);
    } else {
      academyService.addSop(parsed.data);
    }
    setSopModalOpen(false);
  };

  const openCandidateEditor = (cand: Candidate) => {
    setEditingCandidate(cand);
    setCandStatusDraft(cand.status);
    setCandNotesDraft(cand.interviewNotes);
    setCandError('');
  };

  const handleCandidateSave = () => {
    if (!editingCandidate) return;
    try {
      academyService.updateCandidate(editingCandidate.id, candStatusDraft, candNotesDraft);
      setCandError('');
      setEditingCandidate(null);
    } catch (err) {
      setCandError(err instanceof Error ? err.message : 'یادداشت ارزیابی نامعتبر است.');
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Module Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('courses')}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === 'courses'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>دوره‌های آموزشی (LMS)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sops')}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === 'sops'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            <span>فرم‌ها و SOPها</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('resumes')}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === 'resumes'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            <span>رزومه‌بانک</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ${
                activeTab === 'resumes'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              <Lock className="h-2.5 w-2.5" />
              مخصوص مدیران
            </span>
          </button>
        </div>

        {activeTab === 'courses' && canManage && (
          <button
            type="button"
            onClick={openAddCourse}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            <span>افزودن دوره</span>
          </button>
        )}

        {activeTab === 'sops' && canManage && (
          <button
            type="button"
            onClick={openAddSop}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت سند / SOP جدید</span>
          </button>
        )}
      </div>

      {/* TAB 1: LMS COURSES */}
      {activeTab === 'courses' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-1.5">
              {COURSE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCourseCat(cat.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    courseCat === cat.id
                      ? 'bg-sky-50 text-blue-900 ring-1 ring-sky-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={courseQuery}
                  onChange={(e) => setCourseQuery(e.target.value)}
                  placeholder="جستجوی دوره..."
                  className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={() => setCourseSort((prev) => (prev === 'date' ? 'views' : 'date'))}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-blue-900" />
                <span>{courseSort === 'date' ? 'جدیدترین تاریخ' : 'پربازدیدترین'}</span>
              </button>
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <EmptyState
              title="دوره‌ای در این دسته‌بندی یافت نشد"
              description="فیلتر یا عبارت جستجو را تغییر دهید."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredCourses.map((course) => {
                const isCompleted = course.completedByUserIds.includes(currentUserId);
                return (
                  <article
                    key={course.id}
                    className={`flex flex-col rounded-3xl border bg-white p-5 shadow-xs transition hover:shadow-md ${
                      isCompleted ? 'border-emerald-200/80' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {course.isMandatory && <Badge tone="amber">الزامی</Badge>}
                        {course.isRestricted && (
                          <Badge tone="navy">
                            <Lock className="h-2.5 w-2.5" />
                            دسترسی محدود
                          </Badge>
                        )}
                        <Badge tone="ice">{course.departmentTag}</Badge>
                      </div>
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          دیده شده
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-sm leading-6 font-extrabold text-slate-900">
                      {course.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-5 text-slate-600">
                      {course.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {formatDurationFa(course.durationMinutes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                        {formatNumberFa(course.viewCount)} بازدید
                      </span>
                      <span className="mr-auto text-[10px] text-slate-400">
                        {toPersianDigits(course.publishedDate)}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      {course.isRestricted && !canViewRestricted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-[11px] font-bold text-slate-500">
                          <Lock className="h-3.5 w-3.5" />
                          دسترسی ویژه مدیران / واحد تخصصی
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openCourseDetail(course)}
                          className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-900"
                        >
                          مشاهده و جزئیات
                        </button>
                      )}
                      <div className="flex items-center gap-1">
                        {(!course.isRestricted || canViewRestricted) && (
                          <button
                            type="button"
                            onClick={() =>
                              academyService.toggleCourseCompleted(course.id, currentUserId)
                            }
                            className={`rounded-xl border px-3 py-2 text-[11px] font-bold transition ${
                              isCompleted
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {isCompleted ? 'تکمیل شد' : 'ثبت دیده شده'}
                          </button>
                        )}
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditCourse(course)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-blue-900"
                              aria-label="ویرایش دوره"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => academyService.deleteCourse(course.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-700"
                              aria-label="حذف دوره"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FORMS & SOPS HUB */}
      {activeTab === 'sops' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                مرکز متمرکز فرم‌ها و روش‌های اجرایی استاندارد (SOP)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                جایگزین کارتابل سنتی نامه‌ها همراه با کنترل نسخه (Rev) و تاریخ تصویب QA
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={sopQuery}
                onChange={(e) => setSopQuery(e.target.value)}
                placeholder="جستجو با کد یا عنوان سند..."
                className="h-9 w-56 rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          {/* Mobile Stacked Cards (< md) so codes/versions never wrap awkwardly */}
          <div className="space-y-3 md:hidden">
            {filteredSops.map((sop) => (
              <article
                key={sop.id}
                className={`rounded-2xl border p-4 shadow-xs ${
                  sop.isPinned ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {sop.isPinned && <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                    <span className="whitespace-nowrap rounded-md bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-900">
                      {sop.code}
                    </span>
                    <span className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                      {sop.version}
                    </span>
                  </div>
                  <Badge
                    tone={
                      sop.status === 'مصوب'
                        ? 'sage'
                        : sop.status === 'در حال بازنگری'
                          ? 'amber'
                          : 'slate'
                    }
                  >
                    {sop.status}
                  </Badge>
                </div>

                <h4 className="mt-2.5 text-sm font-bold text-slate-900">{sop.title}</h4>
                <p className="mt-1 text-xs leading-5 text-slate-600">{sop.summary}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>
                    {sop.ownerDepartment} • {sop.ownerName}
                  </span>
                  <span className="whitespace-nowrap tabular-nums">{sop.approvalDate}</span>
                </div>

                {canManage && (
                  <div className="mt-2.5 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => academyService.toggleSopPinned(sop.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                      aria-label="پین کردن مدرک"
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSop(sop)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                      aria-label="ویرایش مدرک"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => academyService.deleteSop(sop.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                      aria-label="حذف مدرک"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">کد مدرک</th>
                    <th className="px-4 py-3.5 font-bold">عنوان فرم / SOP</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">نسخه</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">واحد مالک</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">تاریخ تصویب</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">وضعیت</th>
                    {canManage && (
                      <th className="whitespace-nowrap px-4 py-3.5 font-bold">عملیات</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSops.map((sop) => (
                    <tr
                      key={sop.id}
                      className={`transition hover:bg-sky-50/40 ${sop.isPinned ? 'bg-amber-50/40' : ''}`}
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] font-semibold text-blue-900">
                        <div className="flex items-center gap-1.5">
                          {sop.isPinned && <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                          <span>{sop.code}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{sop.title}</span>
                          {sop.isPinned && <Badge tone="amber">پراستفاده</Badge>}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                          {sop.summary}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="whitespace-nowrap rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold text-slate-800">
                          {sop.version}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        <div>{sop.ownerDepartment}</div>
                        <div className="text-[10px] text-slate-400">{sop.ownerName}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600 tabular-nums">
                        {sop.approvalDate}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          tone={
                            sop.status === 'مصوب'
                              ? 'sage'
                              : sop.status === 'در حال بازنگری'
                                ? 'amber'
                                : 'slate'
                          }
                        >
                          {sop.status}
                        </Badge>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => academyService.toggleSopPinned(sop.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                              title="پین / برداشتن پین"
                              aria-label="پین کردن مدرک"
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditSop(sop)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                              aria-label="ویرایش مدرک"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => academyService.deleteSop(sop.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                              aria-label="حذف مدرک"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RESUME BANK (RESTRICTED MANAGER TAB — RBAC DEMO) */}
      {activeTab === 'resumes' && (
        <div>
          {!canViewResumes ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50/60 px-6 py-14 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                دسترسی محدود (مخصوص مدیران و منابع انسانی)
              </h3>
              <p className="mt-2 max-w-md text-xs leading-6 text-slate-600">
                بر اساس ماتریس RBAC، نقش فعلی شما مجوز مشاهده اطلاعات محرمانه متقاضیان استخدام را
                ندارد. برای تست این بخش در دمو، از سایدبار نقش را به «مدیر ارشد»، «منابع انسانی» یا
                «مدیر سیستم» تغییر دهید.
              </p>
              <p className="mt-3 text-[11px] font-medium text-amber-800">
                توجه: این کنترل در فاز اول صرفاً نمایشی است و در فاز دوم باید در سمت سرور اعمال شود.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Status legend row */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-600">
                <span className="font-bold text-slate-700">راهنمای رنگ وضعیت:</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  سبز: پذیرفته‌شده
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-700" />
                  آبی / سرمه‌ای: در حال مصاحبه
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                  قرمز: ردشده
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setResumeFilter('all')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      resumeFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    همه ({toPersianDigits(db.candidates.length)})
                  </button>
                  {(['accepted', 'interviewing', 'rejected'] as CandidateStatus[]).map((st) => {
                    const meta = CANDIDATE_STATUS_META[st];
                    const count = db.candidates.filter((c) => c.status === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setResumeFilter(st)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          resumeFilter === st
                            ? meta.badgeClass
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                        <span>
                          {meta.label} ({toPersianDigits(count)})
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={resumeQuery}
                    onChange={(e) => setResumeQuery(e.target.value)}
                    placeholder="جستجوی متقاضی یا موقعیت..."
                    className="h-9 w-52 rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {filteredCandidates.map((cand) => {
                  const meta = CANDIDATE_STATUS_META[cand.status];
                  const company = db.companies.find((c) => c.id === cand.companyId);
                  return (
                    <div
                      key={cand.id}
                      className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900">{cand.fullName}</h4>
                          <p className="mt-0.5 text-xs font-medium text-blue-900">
                            {cand.targetRole}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {company?.nameFa} • {cand.departmentName}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600 tabular-nums">
                        <span>تحصیلات: {cand.education}</span>
                        <span>سابقه: {toPersianDigits(cand.experienceYears)} سال</span>
                        <span>تاریخ ثبت: {cand.appliedDate}</span>
                      </div>

                      <div className="mt-3 flex-1 rounded-2xl bg-slate-50 p-3 text-xs leading-5 text-slate-700">
                        <span className="font-bold text-slate-900">یادداشت مصاحبه: </span>
                        {cand.interviewNotes}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-[11px] text-slate-400">
                          ارزیاب: {cand.reviewerName}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCandidateEditor(cand)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-900"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>به‌روزرسانی وضعیت / یادداشت</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Course Detail Modal */}
      <Modal
        isOpen={Boolean(liveSelectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={liveSelectedCourse?.title ?? ''}
        subtitle={
          liveSelectedCourse
            ? `${liveSelectedCourse.departmentTag} • مدرس: ${liveSelectedCourse.instructor}`
            : undefined
        }
      >
        {liveSelectedCourse && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {liveSelectedCourse.isMandatory && <Badge tone="amber">الزامی</Badge>}
              {liveSelectedCourse.isRestricted && <Badge tone="navy">دسترسی محدود</Badge>}
              <Badge tone="ice">سطح: {liveSelectedCourse.level}</Badge>
              <Badge tone="slate" className="tabular-nums">
                مدت: {formatDurationFa(liveSelectedCourse.durationMinutes)}
              </Badge>
              <Badge tone="slate" className="tabular-nums">
                {formatNumberFa(liveSelectedCourse.viewCount)} بازدید
              </Badge>
            </div>
            <p className="text-sm leading-7 text-slate-700">{liveSelectedCourse.description}</p>
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs text-slate-600">وضعیت مطالعه شما برای این دوره:</div>
              <button
                type="button"
                onClick={() =>
                  academyService.toggleCourseCompleted(liveSelectedCourse.id, currentUserId)
                }
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  liveSelectedCourse.completedByUserIds.includes(currentUserId)
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-900 text-white hover:bg-blue-900'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {liveSelectedCourse.completedByUserIds.includes(currentUserId)
                    ? 'دیده شده / تکمیل‌شده'
                    : 'علامت‌گذاری به‌عنوان دیده شده'}
                </span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Course Modal */}
      <Modal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourseId ? 'ویرایش دوره آموزشی' : 'افزودن دوره جدید'}
      >
        <form onSubmit={handleCourseSubmit} className="space-y-4" noValidate>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان دوره</label>
            <input
              type="text"
              value={courseForm.title}
              onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">دسته‌بندی</label>
              <select
                value={courseForm.category}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, category: e.target.value as CourseCategory })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="probation">بدو استخدام (الزامی)</option>
                <option value="general">آموزش‌های عمومی</option>
                <option value="department">تخصصی دپارتمان‌ها</option>
                <option value="finance_matrix">ماتریس واحد مالی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                برچسب دپارتمان
              </label>
              <input
                type="text"
                value={courseForm.departmentTag}
                onChange={(e) => setCourseForm({ ...courseForm, departmentTag: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">مدرس</label>
              <input
                type="text"
                value={courseForm.instructor}
                onChange={(e) => setCourseForm({ ...courseForm, instructor: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">مدت (دقیقه)</label>
              <input
                type="number"
                value={courseForm.durationMinutes}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, durationMinutes: Number(e.target.value) })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">سطح</label>
              <select
                value={courseForm.level}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, level: e.target.value as CourseInput['level'] })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="مقدماتی">مقدماتی</option>
                <option value="متوسط">متوسط</option>
                <option value="پیشرفته">پیشرفته</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">توضیحات</label>
            <textarea
              rows={3}
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={courseForm.isMandatory}
                onChange={(e) => setCourseForm({ ...courseForm, isMandatory: e.target.checked })}
                className="h-4 w-4 accent-blue-900"
              />
              دوره الزامی
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={courseForm.isRestricted}
                onChange={(e) => setCourseForm({ ...courseForm, isRestricted: e.target.checked })}
                className="h-4 w-4 accent-blue-900"
              />
              دارای دسترسی محدود دپارتمان
            </label>
          </div>
          {courseError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">
              {courseError}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white"
            >
              ذخیره دوره
            </button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit SOP Modal */}
      <Modal
        isOpen={sopModalOpen}
        onClose={() => setSopModalOpen(false)}
        title={editingSopId ? 'ویرایش فرم / SOP' : 'ثبت فرم یا SOP جدید'}
        subtitle="همراه با کنترل نسخه استاندارد QA"
      >
        <form onSubmit={handleSopSubmit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">کد مدرک</label>
              <input
                type="text"
                dir="ltr"
                value={sopForm.code}
                onChange={(e) => setSopForm({ ...sopForm, code: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نسخه (Rev)</label>
              <input
                type="text"
                dir="ltr"
                value={sopForm.version}
                onChange={(e) => setSopForm({ ...sopForm, version: e.target.value })}
                placeholder="Rev 01"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">تاریخ تصویب</label>
              <input
                type="text"
                value={sopForm.approvalDate}
                onChange={(e) => setSopForm({ ...sopForm, approvalDate: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان سند</label>
            <input
              type="text"
              value={sopForm.title}
              onChange={(e) => setSopForm({ ...sopForm, title: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">دسته</label>
              <select
                value={sopForm.category}
                onChange={(e) =>
                  setSopForm({ ...sopForm, category: e.target.value as SopInput['category'] })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="SOP تضمین کیفیت">SOP تضمین کیفیت</option>
                <option value="فرم منابع انسانی">فرم منابع انسانی</option>
                <option value="روش اجرایی رگولاتوری">روش اجرایی رگولاتوری</option>
                <option value="فرم مالی و اداری">فرم مالی و اداری</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">واحد مالک</label>
              <input
                type="text"
                value={sopForm.ownerDepartment}
                onChange={(e) => setSopForm({ ...sopForm, ownerDepartment: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">وضعیت</label>
              <select
                value={sopForm.status}
                onChange={(e) =>
                  setSopForm({ ...sopForm, status: e.target.value as SopInput['status'] })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="مصوب">مصوب</option>
                <option value="در حال بازنگری">در حال بازنگری</option>
                <option value="منقضی">منقضی</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              خلاصه کاربرد سند
            </label>
            <textarea
              rows={2}
              value={sopForm.summary}
              onChange={(e) => setSopForm({ ...sopForm, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={sopForm.isPinned}
              onChange={(e) => setSopForm({ ...sopForm, isPinned: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
            پین کردن به‌عنوان فرم پراستفاده
          </label>

          {sopError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">{sopError}</p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setSopModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white"
            >
              ذخیره مدرک
            </button>
          </div>
        </form>
      </Modal>

      {/* Candidate Status Editor Modal */}
      <Modal
        isOpen={Boolean(editingCandidate)}
        onClose={() => setEditingCandidate(null)}
        title={`ارزیابی ${editingCandidate?.fullName ?? ''}`}
        subtitle={editingCandidate?.targetRole}
      >
        {editingCandidate && (
          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                وضعیت متقاضی
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['accepted', 'interviewing', 'rejected'] as CandidateStatus[]).map((st) => {
                  const meta = CANDIDATE_STATUS_META[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCandStatusDraft(st)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                        candStatusDraft === st
                          ? `${meta.badgeClass} ring-2 ring-slate-900/10`
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                یادداشت مصاحبه و بازخورد
              </label>
              <textarea
                rows={4}
                value={candNotesDraft}
                onChange={(e) => setCandNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-6 outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>

            {candError && (
              <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800">
                {candError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditingCandidate(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleCandidateSave}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white"
              >
                ذخیره وضعیت
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
