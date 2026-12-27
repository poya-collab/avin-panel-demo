import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  Lock,
  Mail,
  Phone,
  Pin,
  PlayCircle,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  Candidate,
  CandidateEvaluationDecision,
  CandidateStatus,
  CandidateTag,
  Course,
  CourseCategory,
  CourseType,
  PortalDatabase,
  SopDocument,
  StoredFile,
  UserRole,
} from '../types';
import { academyService } from '../services/academyService';
import { calendarService } from '../services/calendarService';
import { fileStorageService } from '../services/fileStorageService';
import { formatIsoToJalaliDisplay, formatJalaliKey, getTodayJalali } from '../utils/jalali';
import {
  canAccessResumeBank,
  canViewRestrictedCourses,
  hasPermission,
  type PermissionOverrides,
} from '../utils/permissions';
import {
  formatDurationFa,
  formatNumberFa,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/persian';
import {
  candidateCreateSchema,
  candidateEvaluationSchema,
  courseSchema,
  sopSchema,
  type CandidateCreateInput,
  type CourseInput,
  type SopInput,
} from '../utils/schemas';
import { isSafeExternalUrl } from '../utils/videoEmbed';
import { VideoEmbedModal } from '../components/academy/VideoEmbedModal';
import { Badge } from '../components/ui/Badge';
import { Tooltip } from '../components/common/Tooltip';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FileUploadZone } from '../components/ui/FileUploadZone';
import { Modal } from '../components/ui/Modal';
import { TagInput } from '../components/ui/TagInput';

interface AcademyPageProps {
  db: PortalDatabase;
  currentUserId: string;
  actorName: string;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  onNotify: (msg: string) => void;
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

const CANDIDATE_TAGS: CandidateTag[] = ['تخصصی', 'فوری', 'ذخیره استعداد'];
const EVALUATION_DECISIONS: CandidateEvaluationDecision[] = [
  'پیشنهاد جذب',
  'ادامه مصاحبه',
  'عدم تأیید',
];

const DECISION_TONE: Record<CandidateEvaluationDecision, 'sage' | 'blue' | 'rose'> = {
  'پیشنهاد جذب': 'sage',
  'ادامه مصاحبه': 'blue',
  'عدم تأیید': 'rose',
};

export function AcademyPage({
  db,
  currentUserId,
  actorName,
  activeRole,
  permissionOverrides,
  onNotify,
}: AcademyPageProps) {
  const [activeTab, setActiveTab] = useState<'courses' | 'sops' | 'resumes'>('courses');
  const canManage = hasPermission(activeRole, 'academy:manage', permissionOverrides);
  const canViewResumes = canAccessResumeBank(activeRole, permissionOverrides);
  const canViewRestricted = canViewRestrictedCourses(activeRole, permissionOverrides);
  const canViewCompliance =
    activeRole === 'admin' || activeRole === 'hr' || activeRole === 'manager';
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<Course | null>(null);
  const [deleteSopTarget, setDeleteSopTarget] = useState<SopDocument | null>(null);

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
    courseType: 'ویدیویی',
    departmentTag: 'عمومی',
    targetCompanyId: 'group',
    prerequisites: '',
    instructor: '',
    durationMinutes: 60,
    level: 'مقدماتی',
    expiryJalali: '',
    videoUrl: '',
    isMandatory: false,
    isRestricted: false,
  });
  const [courseAttachments, setCourseAttachments] = useState<StoredFile[]>([]);
  const [courseError, setCourseError] = useState('');
  const [videoPreview, setVideoPreview] = useState<{ title: string; url: string } | null>(null);

  // SOPs state
  const [sopQuery, setSopQuery] = useState('');
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [editingSopId, setEditingSopId] = useState<string | null>(null);
  const [sopForm, setSopForm] = useState<SopInput>({
    code: '',
    title: '',
    category: 'SOP تضمین کیفیت',
    version: 'Rev 01',
    approvalDate: toPersianDigits(formatJalaliKey(getTodayJalali()).replace(/-/g, '/')),
    ownerDepartment: 'تضمین کیفیت',
    ownerName: '',
    status: 'مصوب',
    isPinned: false,
    summary: '',
    fileSizeLabel: '۲۵۰ KB',
  });
  const [sopAttachments, setSopAttachments] = useState<StoredFile[]>([]);
  const [sopError, setSopError] = useState('');

  const canEditResumes = hasPermission(activeRole, 'resume_bank:edit', permissionOverrides);

  // Resume Bank state
  const [resumeFilter, setResumeFilter] = useState<CandidateStatus | 'all'>('all');
  const [resumeQuery, setResumeQuery] = useState('');
  const [addCandidateOpen, setAddCandidateOpen] = useState(false);
  const [newCandForm, setNewCandForm] = useState<CandidateCreateInput>({
    fullName: '',
    targetRole: '',
    companyId: db.companies[0]?.id ?? 'avin-darou',
    departmentName: 'تضمین کیفیت',
    email: '',
    phone: '',
    education: 'کارشناسی',
    experienceYears: 2,
    skills: [],
    linkedinUrl: '',
  });
  const [newCandResume, setNewCandResume] = useState<StoredFile | undefined>(undefined);
  const [newCandError, setNewCandError] = useState('');

  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const [candStatusDraft, setCandStatusDraft] = useState<CandidateStatus>('interviewing');
  const [candRatingDraft, setCandRatingDraft] = useState<number>(3);
  const [candTagsDraft, setCandTagsDraft] = useState<CandidateTag[]>([]);
  const [candNotesDraft, setCandNotesDraft] = useState('');
  const [candError, setCandError] = useState('');

  // Multi-interviewer evaluation draft
  const [evalAuthorId, setEvalAuthorId] = useState(currentUserId);
  const [evalScore, setEvalScore] = useState(4);
  const [evalDecision, setEvalDecision] = useState<CandidateEvaluationDecision>('پیشنهاد جذب');
  const [evalNote, setEvalNote] = useState('');
  const [evalError, setEvalError] = useState('');

  const [interviewDate, setInterviewDate] = useState(() => formatJalaliKey(getTodayJalali()));
  const [interviewTime, setInterviewTime] = useState('10:30');
  const [interviewLocation, setInterviewLocation] = useState('اتاق جلسات منابع انسانی / آنلاین');
  const [selectedInterviewers, setSelectedInterviewers] = useState<string[]>([actorName]);
  const [interviewError, setInterviewError] = useState('');

  const editingCandidate = editingCandidateId
    ? (db.candidates.find((c) => c.id === editingCandidateId) ?? null)
    : null;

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
      courseType: 'ویدیویی',
      departmentTag: 'عمومی',
      targetCompanyId: 'group',
      prerequisites: '',
      instructor: 'الهام نوری',
      durationMinutes: 90,
      level: 'مقدماتی',
      expiryJalali: '',
      videoUrl: '',
      isMandatory: false,
      isRestricted: false,
    });
    setCourseAttachments([]);
    setCourseError('');
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: Course) => {
    setEditingCourseId(c.id);
    setCourseForm({
      title: c.title,
      description: c.description,
      category: c.category,
      courseType: c.courseType,
      departmentTag: c.departmentTag,
      targetCompanyId: c.targetCompanyId,
      prerequisites: c.prerequisites,
      instructor: c.instructor,
      durationMinutes: c.durationMinutes,
      level: c.level,
      expiryJalali: c.expiryJalali ?? '',
      videoUrl: c.videoUrl ?? '',
      isMandatory: c.isMandatory,
      isRestricted: c.isRestricted,
    });
    setCourseAttachments(c.attachments);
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
      academyService.updateCourse(editingCourseId, parsed.data, courseAttachments);
      onNotify('دوره آموزشی به‌روزرسانی شد.');
    } else {
      academyService.addCourse(parsed.data, courseAttachments);
      onNotify('دوره آموزشی جدید ثبت شد.');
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
      approvalDate: toPersianDigits(formatJalaliKey(getTodayJalali()).replace(/-/g, '/')),
      ownerDepartment: 'تضمین کیفیت',
      ownerName: 'سارا کاظمی',
      status: 'مصوب',
      isPinned: false,
      summary: '',
      fileSizeLabel: '۳۱۰ KB',
    });
    setSopAttachments([]);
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
    setSopAttachments(s.attachments);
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
      academyService.updateSop(editingSopId, parsed.data, sopAttachments);
      onNotify('سند / SOP به‌روزرسانی شد.');
    } else {
      academyService.addSop(parsed.data, sopAttachments);
      onNotify('سند / SOP جدید ثبت شد.');
    }
    setSopModalOpen(false);
  };

  const openAddCandidate = () => {
    setNewCandForm({
      fullName: '',
      targetRole: '',
      companyId: db.companies[0]?.id ?? 'avin-darou',
      departmentName: db.departments[0]?.name ?? 'تضمین کیفیت',
      email: '',
      phone: '',
      education: 'کارشناسی',
      experienceYears: 2,
      skills: [],
      linkedinUrl: '',
    });
    setNewCandResume(undefined);
    setNewCandError('');
    setAddCandidateOpen(true);
  };

  const handleAddCandidateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = candidateCreateSchema.safeParse(newCandForm);
    if (!parsed.success) {
      setNewCandError(parsed.error.issues[0]?.message ?? 'اطلاعات متقاضی نامعتبر است');
      return;
    }
    try {
      academyService.addCandidate(parsed.data, actorName, newCandResume);
      setNewCandError('');
      setAddCandidateOpen(false);
      onNotify(`پرونده «${parsed.data.fullName}» در رزومه‌بانک ثبت شد.`);
    } catch (err) {
      setNewCandError(err instanceof Error ? err.message : 'خطا در ثبت متقاضی');
    }
  };

  const openCandidateEditor = (cand: Candidate) => {
    setEditingCandidateId(cand.id);
    setCandStatusDraft(cand.status);
    setCandRatingDraft(cand.rating);
    setCandTagsDraft(cand.tags);
    setCandNotesDraft(cand.interviewNotes);
    setEvalAuthorId(currentUserId);
    setEvalScore(4);
    setEvalDecision('پیشنهاد جذب');
    setEvalNote('');
    setEvalError('');
    setInterviewDate(cand.scheduledInterviewDate ?? formatJalaliKey(getTodayJalali()));
    setSelectedInterviewers(
      cand.scheduledInterviewers && cand.scheduledInterviewers.length > 0
        ? cand.scheduledInterviewers
        : [actorName],
    );
    setInterviewError('');
    setCandError('');
  };

  const handleAddEvaluation = () => {
    if (!editingCandidate) return;
    const evaluator = db.employees.find((e) => e.id === evalAuthorId);
    const parsed = candidateEvaluationSchema.safeParse({
      evaluatorName: evaluator?.fullName ?? actorName,
      evaluatorRole: evaluator?.primaryTitle ?? 'ارزیاب مصاحبه',
      score: evalScore,
      decision: evalDecision,
      note: evalNote,
    });
    if (!parsed.success) {
      setEvalError(parsed.error.issues[0]?.message ?? 'اطلاعات ارزیابی نامعتبر است');
      return;
    }
    try {
      academyService.addCandidateEvaluation(editingCandidate.id, parsed.data);
      setEvalNote('');
      setEvalError('');
      onNotify(`ارزیابی ${parsed.data.evaluatorName} ثبت شد.`);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'خطا در ثبت ارزیابی');
    }
  };

  const toggleInterviewer = (name: string) => {
    setSelectedInterviewers((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  };

  const handleCandidateSave = () => {
    if (!editingCandidate) return;
    try {
      academyService.updateCandidate(
        editingCandidate.id,
        candStatusDraft,
        candNotesDraft,
        candRatingDraft,
        candTagsDraft,
        actorName,
      );
      setCandError('');
      onNotify(`وضعیت و ارزیابی «${editingCandidate.fullName}» ذخیره شد.`);
    } catch (err) {
      setCandError(err instanceof Error ? err.message : 'یادداشت ارزیابی نامعتبر است.');
    }
  };

  const handleScheduleInterview = () => {
    if (!editingCandidate) return;
    if (selectedInterviewers.length === 0) {
      setInterviewError('حداقل یک مصاحبه‌کننده انتخاب کنید.');
      return;
    }
    const normalizedDate = toEnglishDigits(interviewDate).trim().replace(/\//g, '-');
    if (!/^14\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(normalizedDate)) {
      setInterviewError(
        `فرمت تاریخ مصاحبه معتبر نیست (مثلاً ${toPersianDigits(getTodayJalali().year)}/۱۰/۰۵ یا ${getTodayJalali().year}-10-05).`,
      );
      return;
    }
    const normalizedTime = toEnglishDigits(interviewTime).trim();
    if (!/^\d{1,2}:\d{2}$/.test(normalizedTime)) {
      setInterviewError('فرمت ساعت مصاحبه معتبر نیست (مثلاً 10:30).');
      return;
    }
    try {
      const scope = hasPermission(activeRole, 'calendar:manage_holding', permissionOverrides)
        ? 'company'
        : hasPermission(activeRole, 'calendar:manage_department', permissionOverrides)
          ? 'department'
          : 'personal';
      const interviewerList = selectedInterviewers.join('، ');
      const invitedEmployeeIds = db.employees
        .filter((emp) => selectedInterviewers.includes(emp.fullName))
        .map((emp) => emp.id);
      calendarService.addEvent(
        {
          title: `مصاحبه ${editingCandidate.fullName} (${editingCandidate.targetRole})`,
          dateJalali: normalizedDate,
          timeLabel: normalizedTime,
          location: interviewLocation,
          description: `مصاحبه تخصصی واحد ${editingCandidate.departmentName} — مصاحبه‌کنندگان: ${interviewerList}`,
          category: 'جلسه',
          scope,
          companyId: editingCandidate.companyId,
          departmentName: editingCandidate.departmentName,
          isInterview: true,
          invitedEmployeeIds,
        },
        currentUserId,
        activeRole,
        permissionOverrides,
      );
      academyService.setCandidateInterviewDate(
        editingCandidate.id,
        normalizedDate,
        selectedInterviewers,
      );
      setInterviewDate(normalizedDate);
      setInterviewError('');
      onNotify(`جلسه مصاحبه ${editingCandidate.fullName} در تقویم پیشخوان ثبت شد.`);
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'issues' in err &&
        Array.isArray((err as { issues: Array<{ message?: string }> }).issues)
      ) {
        const firstMsg = (err as { issues: Array<{ message?: string }> }).issues[0]?.message;
        setInterviewError(firstMsg ?? 'اطلاعات زمان‌بندی مصاحبه نامعتبر است.');
      } else {
        setInterviewError(err instanceof Error ? err.message : 'خطا در زمان‌بندی مصاحبه');
      }
    }
  };

  const toggleCandidateTag = (tag: CandidateTag) => {
    setCandTagsDraft((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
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

          {canViewResumes && (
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
                مدیران و منابع انسانی
              </span>
            </button>
          )}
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

        {activeTab === 'resumes' && canEditResumes && (
          <button
            type="button"
            onClick={openAddCandidate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
          >
            <UserPlus className="h-4 w-4 text-amber-300" />
            <span>ثبت متقاضی جدید</span>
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
                        <Badge tone="slate">{course.courseType}</Badge>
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
                        {formatIsoToJalaliDisplay(course.publishedDate)}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      {course.isRestricted && !canViewRestricted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-[11px] font-bold text-slate-500">
                          <Lock className="h-3.5 w-3.5" />
                          دسترسی ویژه مدیران / واحد تخصصی
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCourseDetail(course)}
                            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-900"
                          >
                            مشاهده و جزئیات
                          </button>
                          {course.videoUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setVideoPreview({ title: course.title, url: course.videoUrl ?? '' })
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-2 text-[11px] font-bold text-blue-900 hover:bg-sky-100"
                              aria-label="پخش ویدیوی دوره"
                            >
                              <PlayCircle className="h-3.5 w-3.5" />
                              ویدیو
                            </button>
                          )}
                        </div>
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
                              onClick={() => setDeleteCourseTarget(course)}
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
            {filteredSops.map((sop) => {
              const ackMap = sop.acknowledgedBy ?? {};
              const isAcked = Boolean(ackMap[currentUserId]);
              const ackCount = Object.keys(ackMap).length;
              const compliancePct = Math.min(
                100,
                Math.round((ackCount / Math.max(1, db.employees.length)) * 100),
              );
              return (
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

                  {sop.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {sop.attachments.map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => {
                            if (!fileStorageService.downloadFile(file)) {
                              onNotify(
                                'این فایل صرفاً نمونه نمایشی است؛ فایل‌های بارگذاری‌شده توسط شما قابل دانلود هستند.',
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-blue-900 hover:bg-sky-100"
                        >
                          <Download className="h-3 w-3" />
                          <span className="max-w-[160px] truncate">{file.name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    {isAcked ? (
                      <Tooltip
                        text="تاریخ ثبت تأییدیه مطالعه این دستورالعمل توسط شما"
                        align="start"
                      >
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          مطالعه شد ({ackMap[currentUserId]})
                        </span>
                      </Tooltip>
                    ) : (
                      <Tooltip
                        text="ثبت رسمی مطالعه آخرین نسخه این سند برای گزارش انطباق QA"
                        align="start"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            academyService.acknowledgeSop(sop.id, currentUserId);
                            onNotify(`مطالعه سند «${sop.code}» ثبت شد.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-900"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          مطالعه کردم
                        </button>
                      </Tooltip>
                    )}
                    {canViewCompliance && (
                      <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                        انطباق مطالعه: {toPersianDigits(compliancePct)}٪ (
                        {toPersianDigits(ackCount)} از {toPersianDigits(db.employees.length)})
                      </span>
                    )}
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
                        onClick={() => setDeleteSopTarget(sop)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                        aria-label="حذف مدرک"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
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
                    <th className="whitespace-nowrap px-4 py-3.5 font-bold">تأیید مطالعه</th>
                    {canManage && (
                      <th className="whitespace-nowrap px-4 py-3.5 font-bold">عملیات</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSops.map((sop) => {
                    const ackMap = sop.acknowledgedBy ?? {};
                    const isAcked = Boolean(ackMap[currentUserId]);
                    const ackCount = Object.keys(ackMap).length;
                    const compliancePct = Math.min(
                      100,
                      Math.round((ackCount / Math.max(1, db.employees.length)) * 100),
                    );
                    return (
                      <tr
                        key={sop.id}
                        className={`transition hover:bg-sky-50/40 ${sop.isPinned ? 'bg-amber-50/40' : ''}`}
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] font-semibold text-blue-900">
                          <div className="flex items-center gap-1.5">
                            {sop.isPinned && (
                              <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            )}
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
                          {sop.attachments.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {sop.attachments.map((file) => (
                                <button
                                  key={file.id}
                                  type="button"
                                  onClick={() => {
                                    if (!fileStorageService.downloadFile(file)) {
                                      onNotify(
                                        'این فایل صرفاً نمونه نمایشی است؛ فایل‌های بارگذاری‌شده توسط شما قابل دانلود هستند.',
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-blue-900 hover:bg-sky-100"
                                >
                                  <Download className="h-3 w-3" />
                                  <span className="max-w-[160px] truncate">{file.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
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
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            {isAcked ? (
                              <Tooltip text="مطالعه این نسخه توسط شما تأیید شده است">
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                                  <CheckCircle2 className="h-3 w-3" />
                                  مطالعه شد
                                </span>
                              </Tooltip>
                            ) : (
                              <Tooltip text="ثبت رسمی مطالعه آخرین نسخه این سند برای گزارش انطباق QA">
                                <button
                                  type="button"
                                  onClick={() => {
                                    academyService.acknowledgeSop(sop.id, currentUserId);
                                    onNotify(`مطالعه سند «${sop.code}» ثبت شد.`);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-blue-900"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  مطالعه کردم
                                </button>
                              </Tooltip>
                            )}
                            {canViewCompliance && (
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 tabular-nums">
                                <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-emerald-600"
                                    style={{ width: `${compliancePct}%` }}
                                  />
                                </div>
                                <span className="font-semibold text-slate-700">
                                  {toPersianDigits(compliancePct)}٪
                                </span>
                              </div>
                            )}
                          </div>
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
                                onClick={() => setDeleteSopTarget(sop)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                                aria-label="حذف مدرک"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RESUME BANK (RESTRICTED MANAGER TAB — RBAC) */}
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
                بر اساس سیاست کنترل دسترسی سازمانی، سطح دسترسی فعلی شما مجوز مشاهده پرونده متقاضیان
                استخدام را ندارد.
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
                    <article
                      key={cand.id}
                      onClick={() => openCandidateEditor(cand)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openCandidateEditor(cand);
                        }
                      }}
                      className="flex cursor-pointer flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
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
                        <Tooltip text="وضعیت فعلی متقاضی در فرآیند جذب و مصاحبه" align="end">
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                            {meta.label}
                          </span>
                        </Tooltip>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <Tooltip
                          text="میانگین امتیاز ثبت‌شده توسط مصاحبه‌کنندگان (از ۵)"
                          align="start"
                        >
                          <span
                            className="inline-flex items-center gap-0.5"
                            aria-label={`امتیاز ${toPersianDigits(cand.rating)}`}
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`h-3.5 w-3.5 ${
                                  n <= cand.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-200'
                                }`}
                              />
                            ))}
                          </span>
                        </Tooltip>
                        {cand.tags.map((t) => (
                          <Badge key={t} tone={t === 'فوری' ? 'amber' : 'ice'}>
                            {t}
                          </Badge>
                        ))}
                        {cand.scheduledInterviewDate && (
                          <Badge tone="sage" className="tabular-nums">
                            مصاحبه: {toPersianDigits(cand.scheduledInterviewDate)}
                          </Badge>
                        )}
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
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>پرونده کامل / زمان‌بندی مصاحبه</span>
                        </span>
                      </div>
                    </article>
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
        maxWidthClass="max-w-4xl"
      >
        {liveSelectedCourse && (
          <div className="grid gap-4 md:grid-cols-12">
            <div className="space-y-3 md:col-span-7">
              <div className="flex flex-wrap gap-2">
                {liveSelectedCourse.isMandatory && <Badge tone="amber">الزامی</Badge>}
                {liveSelectedCourse.isRestricted && <Badge tone="navy">دسترسی محدود</Badge>}
                <Badge tone="ice">نوع: {liveSelectedCourse.courseType}</Badge>
                <Badge tone="ice">سطح: {liveSelectedCourse.level}</Badge>
                <Badge tone="slate" className="tabular-nums">
                  مدت: {formatDurationFa(liveSelectedCourse.durationMinutes)}
                </Badge>
                <Badge tone="slate" className="tabular-nums">
                  {formatNumberFa(liveSelectedCourse.viewCount)} بازدید
                </Badge>
                {liveSelectedCourse.expiryJalali && (
                  <Badge tone="amber" className="tabular-nums">
                    انقضا: {toPersianDigits(liveSelectedCourse.expiryJalali)}
                  </Badge>
                )}
              </div>
              <p className="text-sm leading-7 text-slate-700">{liveSelectedCourse.description}</p>
              {liveSelectedCourse.prerequisites && (
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <strong className="text-slate-800">پیش‌نیازها: </strong>
                  {liveSelectedCourse.prerequisites}
                </div>
              )}
            </div>
            <div className="space-y-3 md:col-span-5">
              {liveSelectedCourse.videoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setVideoPreview({
                      title: liveSelectedCourse.title,
                      url: liveSelectedCourse.videoUrl ?? '',
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-900 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <PlayCircle className="h-4 w-4 text-amber-300" />
                  پخش ویدیو در همین صفحه
                </button>
              )}
              {liveSelectedCourse.attachments.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3">
                  <div className="text-xs font-bold text-slate-800">فایل‌های پیوست دوره</div>
                  {liveSelectedCourse.attachments.map((file) => (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => {
                        if (!fileStorageService.downloadFile(file)) {
                          onNotify(
                            'این فایل صرفاً نمونه نمایشی است؛ فایل‌های بارگذاری‌شده توسط شما قابل دانلود هستند.',
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-800 hover:bg-sky-50"
                    >
                      <span className="truncate font-semibold">{file.name}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-blue-900">
                        <Download className="h-3.5 w-3.5" />
                        دانلود
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="mb-2 text-xs text-slate-600">وضعیت مطالعه شما برای این دوره:</div>
                <button
                  type="button"
                  onClick={() =>
                    academyService.toggleCourseCompleted(liveSelectedCourse.id, currentUserId)
                  }
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    liveSelectedCourse.completedByUserIds.includes(currentUserId)
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-slate-900 text-white hover:bg-blue-900'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {liveSelectedCourse.completedByUserIds.includes(currentUserId)
                      ? 'دیده شده / تکمیل‌شده'
                      : 'این دوره را دیدم'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Course Modal */}
      <Modal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourseId ? 'ویرایش دوره آموزشی' : 'افزودن دوره جدید'}
        maxWidthClass="max-w-4xl"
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
          <div className="grid gap-3 sm:grid-cols-3">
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">نوع دوره</label>
              <select
                value={courseForm.courseType}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, courseType: e.target.value as CourseType })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="ویدیویی">ویدیویی</option>
                <option value="متنی">متنی</option>
                <option value="وبینار">وبینار</option>
                <option value="ترکیبی">ترکیبی</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">شرکت هدف</label>
              <select
                value={courseForm.targetCompanyId}
                onChange={(e) => setCourseForm({ ...courseForm, targetCompanyId: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              >
                <option value="group">کل هلدینگ اوین</option>
                {db.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFa}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تاریخ انقضا (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={courseForm.expiryJalali ?? ''}
                onChange={(e) => setCourseForm({ ...courseForm, expiryJalali: e.target.value })}
                placeholder="1406/12/29"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums"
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">پیش‌نیازها</label>
              <input
                type="text"
                value={courseForm.prerequisites}
                onChange={(e) => setCourseForm({ ...courseForm, prerequisites: e.target.value })}
                placeholder="مثلاً آشنایی با اصول GMP"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                لینک ویدیو یا منبع (آپارات / YouTube / MP4)
              </label>
              <input
                type="url"
                dir="ltr"
                value={courseForm.videoUrl ?? ''}
                onChange={(e) => setCourseForm({ ...courseForm, videoUrl: e.target.value })}
                placeholder="https://www.aparat.com/v/..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs"
              />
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
          <FileUploadZone
            label="بارگذاری فایل‌های پیوست دوره (PDF / Word / اسلاید)"
            category="course"
            files={courseAttachments}
            onAddFile={(file) => setCourseAttachments((prev) => [...prev, file])}
            onRemoveFile={(fileId) =>
              setCourseAttachments((prev) => prev.filter((f) => f.id !== fileId))
            }
            compact
          />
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

          <FileUploadZone
            label="بارگذاری فایل سند / فرم (PDF یا Word)"
            accept=".pdf,.doc,.docx,.xlsx"
            category="sop"
            files={sopAttachments}
            onAddFile={(file) => setSopAttachments((prev) => [...prev, file])}
            onRemoveFile={(fileId) =>
              setSopAttachments((prev) => prev.filter((f) => f.id !== fileId))
            }
            compact
          />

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

      {/* Rich Candidate Detail & Evaluation Modal */}
      <Modal
        isOpen={Boolean(editingCandidate)}
        onClose={() => setEditingCandidateId(null)}
        title={`پرونده متقاضی: ${editingCandidate?.fullName ?? ''}`}
        subtitle={
          editingCandidate
            ? `${editingCandidate.targetRole} • ${editingCandidate.departmentName}`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {editingCandidate &&
          (() => {
            const evaluations = editingCandidate.evaluations ?? [];
            const avgScore =
              evaluations.length > 0
                ? (
                    evaluations.reduce((sum, item) => sum + item.score, 0) / evaluations.length
                  ).toFixed(1)
                : editingCandidate.rating.toFixed(1);
            return (
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Left Column: Contact, Editable Skills, Resume, Per-Evaluator History */}
                <div className="space-y-3.5 lg:col-span-5">
                  <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-blue-900" />
                      <span dir="ltr" className="truncate font-mono">
                        {editingCandidate.email}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-emerald-700" />
                      <span dir="ltr">{editingCandidate.phone}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600 tabular-nums">
                      <span>
                        تحصیلات:{' '}
                        <strong className="text-slate-900">{editingCandidate.education}</strong>
                      </span>
                      <span>
                        سابقه:{' '}
                        <strong className="text-slate-900">
                          {toPersianDigits(editingCandidate.experienceYears)} سال
                        </strong>
                      </span>
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <TagInput
                        label="مهارت‌ها و برچسب‌های تخصصی"
                        tags={editingCandidate.skills}
                        onChange={(nextSkills) =>
                          academyService.updateCandidateSkills(editingCandidate.id, nextSkills)
                        }
                        placeholder="مهارت جدید و Enter..."
                        chipClassName="bg-white text-slate-800 border-slate-200"
                        addButtonLabel="افزودن مهارت"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {editingCandidate.linkedinUrl &&
                        isSafeExternalUrl(editingCandidate.linkedinUrl) && (
                          <a
                            href={editingCandidate.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-blue-900 ring-1 ring-slate-200 hover:bg-sky-50"
                          >
                            <ExternalLink className="h-3 w-3" />
                            لینکدین
                          </a>
                        )}
                      {editingCandidate.portfolioUrl &&
                        isSafeExternalUrl(editingCandidate.portfolioUrl) && (
                          <a
                            href={editingCandidate.portfolioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                            نمونه‌کار
                          </a>
                        )}
                    </div>
                  </div>

                  {/* Resume PDF Upload / Preview / Download */}
                  <FileUploadZone
                    label="فایل رزومه متقاضی (PDF / DOCX)"
                    accept=".pdf,.doc,.docx"
                    category="resume"
                    files={editingCandidate.resumeFile ? [editingCandidate.resumeFile] : []}
                    onAddFile={(file) => {
                      academyService.attachCandidateResume(editingCandidate.id, file);
                      onNotify('فایل رزومه متقاضی پیوست شد.');
                    }}
                    compact
                  />

                  {/* Per-Interviewer Evaluations List */}
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-900">
                        ارزیابی مصاحبه‌کنندگان ({toPersianDigits(evaluations.length)})
                      </h4>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 tabular-nums">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        میانگین: {toPersianDigits(avgScore)} از ۵
                      </span>
                    </div>
                    {evaluations.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-400">
                        هنوز ارزیابی مستقل ثبت نشده است.
                      </p>
                    ) : (
                      <div className="max-h-52 space-y-2 overflow-y-auto">
                        {evaluations.map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <div>
                                <span className="font-bold text-slate-900">{ev.evaluatorName}</span>
                                <span className="mr-1.5 text-[10px] text-slate-500">
                                  ({ev.evaluatorRole})
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 tabular-nums">
                                {ev.dateJalali}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    className={`h-3 w-3 ${
                                      n <= ev.score
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                ))}
                              </span>
                              <Badge tone={DECISION_TONE[ev.decision]}>{ev.decision}</Badge>
                            </div>
                            <p className="mt-1.5 leading-5 text-slate-700">{ev.note}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Add Evaluation, Overall Status & Interview Scheduler */}
                <div className="space-y-3.5 lg:col-span-7">
                  {/* New Multi-Interviewer Evaluation Form */}
                  <div className="space-y-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                    <h4 className="text-xs font-bold text-emerald-950">
                      ثبت امتیاز و نظر مصاحبه‌کننده جدید
                    </h4>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          مصاحبه‌کننده / ارزیاب
                        </label>
                        <select
                          value={evalAuthorId}
                          onChange={(e) => setEvalAuthorId(e.target.value)}
                          className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                        >
                          {db.employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.fullName} — {emp.primaryTitle}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          نظر نهایی ارزیاب
                        </label>
                        <select
                          value={evalDecision}
                          onChange={(e) =>
                            setEvalDecision(e.target.value as CandidateEvaluationDecision)
                          }
                          className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                        >
                          {EVALUATION_DECISIONS.map((dec) => (
                            <option key={dec} value={dec}>
                              {dec}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[11px] font-semibold text-slate-700">
                        امتیاز ارزیاب ({toPersianDigits(evalScore)} از ۵):
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setEvalScore(n)}
                            className="rounded-lg p-1 hover:bg-amber-50"
                            aria-label={`امتیاز ارزیاب ${n}`}
                          >
                            <Star
                              className={`h-4 w-4 ${
                                n <= evalScore ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={evalNote}
                      onChange={(e) => setEvalNote(e.target.value)}
                      placeholder="مشاهدات تخصصی، نقاط قوت و جمع‌بندی مصاحبه..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs leading-5 outline-none focus:border-emerald-700"
                    />
                    {evalError && (
                      <p className="rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] text-orange-800">
                        {evalError}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleAddEvaluation}
                      className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      ثبت نظر ارزیاب در پرونده
                    </button>
                  </div>

                  {/* Overall Status & Tags */}
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        وضعیت کلی متقاضی
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['accepted', 'interviewing', 'rejected'] as CandidateStatus[]).map(
                          (st) => {
                            const meta = CANDIDATE_STATUS_META[st];
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setCandStatusDraft(st)}
                                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                                  candStatusDraft === st
                                    ? `${meta.badgeClass} ring-2 ring-slate-900/10`
                                    : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                                {meta.label}
                              </button>
                            );
                          },
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          امتیاز کلی ({toPersianDigits(candRatingDraft)} از ۵)
                        </label>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setCandRatingDraft(n)}
                              className="rounded-lg p-1 hover:bg-amber-50"
                              aria-label={`امتیاز ${n}`}
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  n <= candRatingDraft
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                          <Tag className="h-3.5 w-3.5" />
                          برچسب‌ها
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {CANDIDATE_TAGS.map((tag) => {
                            const active = candTagsDraft.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => toggleCandidateTag(tag)}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                                  active
                                    ? 'border-blue-900 bg-blue-900 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={candNotesDraft}
                      onChange={(e) => setCandNotesDraft(e.target.value)}
                      placeholder="خلاصه وضعیت نهایی..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs leading-5 outline-none focus:border-blue-900 focus:bg-white"
                    />

                    {candError && (
                      <p className="rounded-xl bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-800">
                        {candError}
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleCandidateSave}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900"
                      >
                        ذخیره وضعیت کلی
                      </button>
                    </div>
                  </div>

                  {/* Schedule Interview into Dashboard Jalali Calendar */}
                  <div className="space-y-2.5 rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-blue-950">
                        <CalendarPlus className="h-4 w-4 text-blue-900" />
                        زمان‌بندی مصاحبه (ثبت مستقیم در تقویم)
                      </h4>
                      {editingCandidate.scheduledInterviewDate && (
                        <Badge tone="sage" className="tabular-nums">
                          زمان فعلی: {toPersianDigits(editingCandidate.scheduledInterviewDate)}
                        </Badge>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        dir="ltr"
                        value={interviewDate}
                        onChange={(e) => setInterviewDate(e.target.value)}
                        placeholder={formatJalaliKey(getTodayJalali())}
                        className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-left text-xs tabular-nums"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={interviewTime}
                        onChange={(e) => setInterviewTime(e.target.value)}
                        placeholder="10:30"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-left text-xs tabular-nums"
                      />
                      <input
                        type="text"
                        value={interviewLocation}
                        onChange={(e) => setInterviewLocation(e.target.value)}
                        placeholder="محل یا لینک جلسه"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        انتخاب مصاحبه‌کننده(ها)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {db.employees.map((emp) => {
                          const selected = selectedInterviewers.includes(emp.fullName);
                          return (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => toggleInterviewer(emp.fullName)}
                              className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                                selected
                                  ? 'border-blue-900 bg-blue-900 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {emp.fullName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {interviewError && (
                      <p className="rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] text-orange-800">
                        {interviewError}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleScheduleInterview}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      افزودن جلسه مصاحبه به تقویم
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* Add New Candidate Modal */}
      <Modal
        isOpen={addCandidateOpen}
        onClose={() => setAddCandidateOpen(false)}
        title="ثبت متقاضی و رزومه جدید"
        subtitle="افزودن مستقیم متقاضی به بانک رزومه گروه دارویی اوین"
        maxWidthClass="max-w-4xl"
      >
        <form
          onSubmit={handleAddCandidateSubmit}
          className="grid gap-3.5 md:grid-cols-2"
          noValidate
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              نام و نام خانوادگی
            </label>
            <input
              type="text"
              value={newCandForm.fullName}
              onChange={(e) => setNewCandForm({ ...newCandForm, fullName: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">موقعیت شغلی</label>
            <input
              type="text"
              value={newCandForm.targetRole}
              onChange={(e) => setNewCandForm({ ...newCandForm, targetRole: e.target.value })}
              placeholder="مثلاً کارشناس تضمین کیفیت"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">شرکت هدف</label>
            <select
              value={newCandForm.companyId}
              onChange={(e) => setNewCandForm({ ...newCandForm, companyId: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
            >
              {db.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameFa}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">دپارتمان</label>
            <input
              type="text"
              value={newCandForm.departmentName}
              onChange={(e) => setNewCandForm({ ...newCandForm, departmentName: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ایمیل</label>
            <input
              type="email"
              dir="ltr"
              value={newCandForm.email}
              onChange={(e) => setNewCandForm({ ...newCandForm, email: e.target.value })}
              placeholder="candidate@example.com"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">شماره موبایل</label>
            <input
              type="tel"
              dir="ltr"
              value={newCandForm.phone}
              onChange={(e) => setNewCandForm({ ...newCandForm, phone: e.target.value })}
              placeholder="09124564566"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">تحصیلات</label>
            <input
              type="text"
              value={newCandForm.education}
              onChange={(e) => setNewCandForm({ ...newCandForm, education: e.target.value })}
              placeholder="مثلاً کارشناسی ارشد داروسازی"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              سابقه کار (سال)
            </label>
            <input
              type="number"
              min={0}
              value={newCandForm.experienceYears}
              onChange={(e) =>
                setNewCandForm({ ...newCandForm, experienceYears: Number(e.target.value) })
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <TagInput
              label="مهارت‌ها"
              tags={newCandForm.skills}
              onChange={(skills) => setNewCandForm({ ...newCandForm, skills })}
              placeholder="مهارت جدید تایپ کنید و Enter بزنید..."
              addButtonLabel="افزودن مهارت"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              آدرس لینکدین (اختیاری)
            </label>
            <input
              type="url"
              dir="ltr"
              value={newCandForm.linkedinUrl ?? ''}
              onChange={(e) => setNewCandForm({ ...newCandForm, linkedinUrl: e.target.value })}
              placeholder="https://www.linkedin.com/in/..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div>
            <FileUploadZone
              label="فایل رزومه (PDF / DOCX)"
              accept=".pdf,.doc,.docx"
              category="resume"
              files={newCandResume ? [newCandResume] : []}
              onAddFile={(file) => setNewCandResume(file)}
              onRemoveFile={() => setNewCandResume(undefined)}
              compact
            />
          </div>

          {newCandError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800 md:col-span-2">
              {newCandError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 md:col-span-2">
            <button
              type="button"
              onClick={() => setAddCandidateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              ثبت متقاضی
            </button>
          </div>
        </form>
      </Modal>

      <VideoEmbedModal
        isOpen={Boolean(videoPreview)}
        onClose={() => setVideoPreview(null)}
        title={videoPreview?.title ?? ''}
        url={videoPreview?.url}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteCourseTarget)}
        title="حذف دوره آموزشی"
        message={`آیا از حذف دوره «${deleteCourseTarget?.title ?? ''}» مطمئن هستید؟`}
        confirmLabel="حذف دوره"
        onCancel={() => setDeleteCourseTarget(null)}
        onConfirm={() => {
          if (deleteCourseTarget) {
            academyService.deleteCourse(deleteCourseTarget.id);
            onNotify('دوره آموزشی حذف شد.');
          }
          setDeleteCourseTarget(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteSopTarget)}
        title="حذف سند / SOP"
        message={`آیا از حذف سند «${deleteSopTarget?.title ?? ''}» (${deleteSopTarget?.code ?? ''}) مطمئن هستید؟`}
        confirmLabel="حذف سند"
        onCancel={() => setDeleteSopTarget(null)}
        onConfirm={() => {
          if (deleteSopTarget) {
            academyService.deleteSop(deleteSopTarget.id);
            onNotify('سند / SOP حذف شد.');
          }
          setDeleteSopTarget(null);
        }}
      />
    </div>
  );
}
