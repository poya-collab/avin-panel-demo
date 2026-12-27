export type UserRole = 'admin' | 'manager' | 'hr' | 'employee';

/** Dynamic string identifier so admins can add new subsidiaries at runtime. */
export type CompanyId = string;

export type BrandIconKey = 'flask' | 'pill' | 'globe' | 'building' | 'shield' | 'sparkles';

export type RouteId =
  | 'dashboard'
  | 'portfolio'
  | 'org-chart'
  | 'news'
  | 'academy'
  | 'attendance'
  | 'messages'
  | 'import'
  | 'ai-hub'
  | 'profile';

export interface StoredFile {
  id: string;
  name: string;
  sizeBytes: number;
  sizeLabel: string;
  mimeType: string;
  uploadDate: string;
  previewUrl?: string;
  category: 'course' | 'sop' | 'resume' | 'profile' | 'knowledge' | 'chat';
}

export interface Company {
  id: CompanyId;
  nameFa: string;
  nameEn: string;
  shortName: string;
  code: string;
  monogram: string;
  iconKey: BrandIconKey;
  primaryColor: string;
  accentColor: string;
  logoPath?: string | null;
  tagline: string;
  focusArea: string;
  establishedYear: string;
  headquarters: string;
  accentClass: string;
  badgeBgClass: string;
  badgeTextClass: string;
  producedDrugs: number;
  importedDrugs: number;
}

export interface Department {
  id: string;
  companyId: CompanyId;
  name: string;
  code: string;
  description: string;
  parentDepartmentId: string | null;
  headEmployeeId: string | null;
  colorTone: 'navy' | 'blue' | 'sage' | 'amber' | 'slate';
  customFields?: Record<string, string>;
}

export interface CompanyMembership {
  companyId: CompanyId;
  departmentId: string;
  roleTitle: string;
  isPrimary: boolean;
  activityNote: string;
}

export interface EmployeePost {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  comments: Array<{
    id: string;
    authorId: string;
    text: string;
    createdAt: string;
  }>;
}

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  issuedAt: string;
  code: string;
}

export interface RoleHistoryEntry {
  roleTitle: string;
  companyName: string;
  period: string;
}

export interface NotificationPrefs {
  birthdayAlerts: boolean;
  courseReminders: boolean;
  chatSound: boolean;
  calendarEmails: boolean;
}

/**
 * Single employee record across the entire holding.
 * An employee active in multiple subsidiaries is tagged via `memberships`, never duplicated.
 */
export type EducationLevel = 'دیپلم' | 'کارشناسی' | 'کارشناسی ارشد' | 'دکتری/تخصصی';
export type Gender = 'مرد' | 'زن';
export type MaritalStatus = 'مجرد' | 'متأهل';

export type PermissionKey =
  | 'org:manage'
  | 'company:create'
  | 'role:assign_admin'
  | 'events:manage'
  | 'portfolio:manage'
  | 'calendar:manage_holding'
  | 'calendar:manage_department'
  | 'academy:manage'
  | 'sop:manage'
  | 'course:restricted_view'
  | 'hr:analytics'
  | 'resume_bank:view'
  | 'resume_bank:edit'
  | 'attendance:review'
  | 'attendance:configure'
  | 'data:import'
  | 'ai:configure'
  | 'profile:edit_own'
  | 'ai_hub:access'
  | 'chat:access';

export interface Employee {
  id: string;
  fullName: string;
  handle: string; // unique username without leading '@', e.g. "a.radmehr"
  avatarInitials: string;
  avatarColor: string;
  avatarStyle?: number; // corporate SVG avatar preset 0..5
  avatarPhotoUrl?: string; // custom uploaded profile image data URL
  email: string;
  phoneExt: string;
  directPhone?: string;
  mobilePhone?: string;
  linkedinUrl?: string;
  systemRole: UserRole;
  permissionOverrides?: Partial<Record<PermissionKey, boolean>>;
  primaryTitle: string;
  bio: string;
  officialJobDescription: string;
  joinDate: string; // ISO YYYY-MM-DD
  birthMonthDay?: string; // MM-DD (optional so newly added employees stay unspecified)
  age: number;
  daysAtCompany: number;
  educationLevel: EducationLevel;
  gender?: Gender;
  maritalStatus?: MaritalStatus;
  skills: string[];
  languages: string[];
  officeLocation: string;
  managerId: string | null;
  roleHistory: RoleHistoryEntry[];
  achievements: string[];
  memberships: CompanyMembership[];
  certificates: Certificate[];
  personalDocuments: StoredFile[];
  leaveBalanceDays: number;
  sickLeaveBalanceDays: number;
  notificationPrefs: NotificationPrefs;
  posts: EmployeePost[];
  customFields?: Record<string, string>;
}

export type EventCategory = 'گردهمایی' | 'نمایشگاه' | 'کنگره علمی' | 'خبر سازمانی' | 'آموزشی';
export type PharmaCategory =
  'انکولوژی' | 'قلبی و عروقی' | 'اعصاب و روان' | 'ایمونولوژی' | 'عمومی و سازمانی';

export interface NewsEvent {
  id: string;
  title: string;
  summary: string;
  content: string;
  year: string;
  dateLabel: string;
  dateJalali?: string; // canonical YYYY-MM-DD Jalali key
  location: string;
  eventType: EventCategory;
  pharmaCategory: PharmaCategory;
  companyId: CompanyId | 'group';
  bannerTone: 'navy' | 'ocean' | 'sage' | 'amber';
  featured: boolean;
  attendeesCount: number;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollItem {
  id: string;
  question: string;
  closingLabel: string;
  totalVotes: number;
  votesByUser: Record<string, string>; // employeeId -> optionId
  options: PollOption[];
}

export interface ChallengeParticipant {
  employeeId: string;
  points: number;
  lastActivityLabel: string;
}

export interface ChallengeComment {
  id: string;
  employeeId: string;
  text: string;
  createdAt: string;
}

export interface WellnessChallenge {
  id: string;
  title: string;
  subtitle: string;
  goalLabel: string;
  charityName: string;
  pointsToTomanRate: number;
  totalPoints: number;
  checkInsByUser: Record<string, string>; // employeeId -> Jalali YYYY-MM-DD key
  participants: ChallengeParticipant[];
  comments: ChallengeComment[];
}

export interface SmartNotification {
  id: string;
  type: 'birthday' | 'new_hire' | 'anniversary' | 'milestone';
  title: string;
  description: string;
  dateLabel: string;
  employeeId?: string;
  greetingTemplate?: string;
  targetRoute?: RouteId;
}

export type CourseCategory = 'probation' | 'general' | 'department' | 'finance_matrix';
export type CourseType = 'ویدیویی' | 'متنی' | 'وبینار' | 'ترکیبی';

export interface Course {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  courseType: CourseType;
  departmentTag: string;
  targetCompanyId: CompanyId | 'group';
  prerequisites: string;
  instructor: string;
  durationMinutes: number;
  publishedDate: string; // ISO YYYY-MM-DD
  expiryJalali?: string;
  videoUrl?: string;
  attachments: StoredFile[];
  viewCount: number;
  isMandatory: boolean;
  isRestricted: boolean;
  completedByUserIds: string[];
  level: 'مقدماتی' | 'متوسط' | 'پیشرفته';
}

export type SopStatus = 'مصوب' | 'در حال بازنگری' | 'منقضی';

export interface SopDocument {
  id: string;
  code: string;
  title: string;
  category: 'SOP تضمین کیفیت' | 'فرم منابع انسانی' | 'روش اجرایی رگولاتوری' | 'فرم مالی و اداری';
  version: string; // e.g., Rev 01, Rev 02
  approvalDate: string;
  ownerDepartment: string;
  ownerName: string;
  status: SopStatus;
  isPinned: boolean;
  summary: string;
  fileSizeLabel: string;
  attachments: StoredFile[];
  acknowledgedBy: Record<string, string>; // employeeId -> Jalali display date
}

export type CandidateStatus = 'accepted' | 'rejected' | 'interviewing';
export type CandidateTag = 'تخصصی' | 'فوری' | 'ذخیره استعداد';

export interface CandidateStatusHistoryEntry {
  id: string;
  status: CandidateStatus;
  note: string;
  changedBy: string;
  changedAt: string;
}

export type CandidateEvaluationDecision = 'پیشنهاد جذب' | 'ادامه مصاحبه' | 'عدم تأیید';

export interface CandidateEvaluation {
  id: string;
  evaluatorName: string;
  evaluatorRole: string;
  dateJalali: string;
  score: number; // 1..5
  decision: CandidateEvaluationDecision;
  note: string;
}

export interface Candidate {
  id: string;
  fullName: string;
  targetRole: string;
  departmentName: string;
  companyId: CompanyId;
  email: string;
  phone: string;
  experienceYears: number;
  education: string;
  skills: string[];
  linkedinUrl?: string;
  portfolioUrl?: string;
  appliedDate: string;
  status: CandidateStatus;
  rating: number; // 1..5 (auto-computed average when evaluations exist)
  tags: CandidateTag[];
  interviewNotes: string;
  reviewerName: string;
  resumeFile?: StoredFile;
  statusHistory: CandidateStatusHistoryEntry[];
  evaluations: CandidateEvaluation[];
  scheduledInterviewDate?: string;
  scheduledInterviewers?: string[];
  customFields?: Record<string, string>;
}

export interface ChatAttachment {
  id: string;
  fileName: string;
  sizeLabel: string;
  fileType: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  text: string;
  timestamp: string;
  attachment?: ChatAttachment;
}

export interface ChatThread {
  id: string;
  title: string;
  type: 'direct' | 'group';
  participantIds: string[];
  unreadCount: number;
  lastMessageAt: string;
}

export interface AiAssistant {
  id: string;
  name: string;
  department: string;
  description: string;
  capabilities: string[];
  samplePrompts: string[];
  tone: 'navy' | 'sage' | 'amber';
  iconKey: 'sales' | 'qa' | 'hr';
}

export interface AiMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type AiProvider = 'openai' | 'gemini' | 'anthropic' | 'local';

export interface AiProviderConfig {
  provider: AiProvider;
  endpointUrl: string;
  modelName: string;
  apiKey: string;
  lastTestedAt?: string;
  lastTestOk?: boolean;
}

export interface KnowledgeDocument {
  id: string;
  fileName: string;
  sizeLabel: string;
  fileType: string;
  uploadDate: string;
  status: 'آماده' | 'در حال پردازش';
  enabledAssistantIds: string[];
  previewUrl?: string;
}

export interface UserSession {
  employeeId: string;
  role: UserRole;
  actualRole?: UserRole; // real authenticated account role (never altered by admin role-view switcher)
  loggedInAt: string;
  selectedCompanyId: CompanyId | 'all';
}

export type CalendarEventCategory = 'جلسه' | 'کنگره و رویداد' | 'ممیزی و کیفیت' | 'شخصی' | 'مناسبت';

export type CalendarEventScope = 'holding' | 'company' | 'department' | 'personal';

export type CalendarRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type CalendarReminder = 'none' | '15m' | '1h' | '1d';

export interface CalendarEvent {
  id: string;
  title: string;
  dateJalali: string; // YYYY-MM-DD (Jalali, ASCII digits, e.g. "1405-10-01")
  timeLabel: string; // e.g. "10:00"
  location: string;
  description: string;
  category: CalendarEventCategory;
  scope: CalendarEventScope;
  companyId: CompanyId | 'group';
  departmentName?: string;
  createdByUserId: string;
  linkedNewsEventId?: string;
  recurrence?: CalendarRecurrence;
  reminder?: CalendarReminder;
  invitedEmployeeIds?: string[];
  onlineMeetingUrl?: string;
  isInterview?: boolean;
}

export type DrugType = 'تولیدی' | 'وارداتی';
export type DrugStatus = 'فعال' | 'در حال تمدید';

export interface DrugRecord {
  id: string;
  nameFa: string;
  genericName: string;
  therapeuticCategory:
    'انکولوژی' | 'قلبی و عروقی' | 'اعصاب و روان' | 'ایمونولوژی' | 'عمومی و تخصصی';
  drugType: DrugType;
  companyId: CompanyId;
  licenseCode: string;
  dosageForm: string;
  status: DrugStatus;
  expiryJalali: string;
  customFields?: Record<string, string>;
}

export type AttendanceRequestType = 'مرخصی روزانه' | 'مرخصی ساعتی' | 'مأموریت' | 'اصلاح تردد';
export type AttendanceRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AttendanceRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  companyId: CompanyId;
  type: AttendanceRequestType;
  startDateJalali: string;
  endDateJalali: string;
  startTime?: string;
  endTime?: string;
  reason: string;
  status: AttendanceRequestStatus;
  reviewerName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface MonthlyAttendanceSummary {
  employeeId: string;
  workedHours: number;
  expectedHours: number;
  overtimeHours: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
}

export type AttendanceVendor = 'پگاه‌سیستم' | 'علم و صنعت' | 'چارگون' | 'کسرا' | 'سفارشی / API';

export interface AttendanceIntegrationConfig {
  vendor: AttendanceVendor;
  webhookUrl: string;
  apiKey: string;
  enabled: boolean;
  lastSyncedAt?: string;
}

export interface PortalDatabase {
  version: number;
  companies: Company[];
  departments: Department[];
  employees: Employee[];
  newsEvents: NewsEvent[];
  calendarEvents: CalendarEvent[];
  drugPortfolio: DrugRecord[];
  polls: PollItem[];
  challenge: WellnessChallenge;
  notifications: SmartNotification[];
  courses: Course[];
  sops: SopDocument[];
  candidates: Candidate[];
  knowledgeDocs: KnowledgeDocument[];
  attendanceRequests: AttendanceRequest[];
  attendanceSummaries: MonthlyAttendanceSummary[];
  chatThreads: ChatThread[];
  chatMessages: ChatMessage[];
}
