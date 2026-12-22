export type UserRole = 'admin' | 'manager' | 'hr' | 'employee';

export type CompanyId = 'avin-darou' | 'darou-darman-pars' | 'donya-darou-sepehr';

export type RouteId =
  'dashboard' | 'news' | 'org-chart' | 'portfolio' | 'academy' | 'messages' | 'ai-hub' | 'profile';

export interface Company {
  id: CompanyId;
  nameFa: string;
  nameEn: string;
  shortName: string;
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

/**
 * Crucial structural rule:
 * Single employee record across the entire group.
 * An employee active in multiple subsidiaries is tagged via `memberships`, never duplicated.
 */
export interface Employee {
  id: string;
  fullName: string;
  avatarInitials: string;
  avatarColor: string;
  email: string;
  phoneExt: string;
  systemRole: UserRole;
  primaryTitle: string;
  bio: string;
  officialJobDescription: string;
  joinDate: string; // ISO YYYY-MM-DD
  birthMonthDay: string; // MM-DD (synthetic)
  age: number;
  daysAtCompany: number;
  achievements: string[];
  memberships: CompanyMembership[];
  certificates: Certificate[];
  posts: EmployeePost[];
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
  votedOptionId: string | null;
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
  myCheckInToday: boolean;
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
}

export type CourseCategory = 'probation' | 'general' | 'department' | 'finance_matrix';

export interface Course {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  departmentTag: string;
  instructor: string;
  durationMinutes: number;
  publishedDate: string; // ISO YYYY-MM-DD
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
}

export type CandidateStatus = 'accepted' | 'rejected' | 'interviewing';

export interface Candidate {
  id: string;
  fullName: string;
  targetRole: string;
  departmentName: string;
  companyId: CompanyId;
  experienceYears: number;
  education: string;
  appliedDate: string;
  status: CandidateStatus;
  interviewNotes: string;
  reviewerName: string;
}

export interface ChatAttachment {
  id: string;
  fileName: string;
  sizeLabel: string;
  fileType: string;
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

export interface UserSession {
  employeeId: string;
  role: UserRole;
  loggedInAt: string;
  selectedCompanyId: CompanyId | 'all';
}

export type CalendarEventCategory = 'جلسه' | 'کنگره و رویداد' | 'ممیزی و کیفیت' | 'شخصی' | 'مناسبت';

export type CalendarEventScope = 'holding' | 'company' | 'department' | 'personal';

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
  licenseCode: string; // Synthetic code e.g., AVN-IRC-4012
  dosageForm: string;
  status: DrugStatus;
  expiryJalali: string;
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
  chatThreads: ChatThread[];
  chatMessages: ChatMessage[];
}
