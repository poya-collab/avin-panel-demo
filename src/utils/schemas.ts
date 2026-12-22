import { z } from 'zod';

const companyIdEnum = z.enum(['avin-darou', 'darou-darman-pars', 'donya-darou-sepehr']);
const userRoleEnum = z.enum(['admin', 'manager', 'hr', 'employee']);

export const departmentSchema = z.object({
  companyId: companyIdEnum,
  name: z.string().trim().min(2, 'نام دپارتمان باید حداقل ۲ کاراکتر باشد').max(80),
  code: z.string().trim().min(2, 'کد دپارتمان الزامی است').max(16),
  description: z.string().trim().min(4, 'توضیح کوتاه دپارتمان الزامی است').max(300),
  parentDepartmentId: z.string().nullable(),
  headEmployeeId: z.string().nullable(),
  colorTone: z.enum(['navy', 'blue', 'sage', 'amber', 'slate']),
});

export const employeeSchema = z.object({
  fullName: z.string().trim().min(3, 'نام و نام خانوادگی الزامی است').max(80),
  email: z.string().trim().email('ایمیل سازمانی معتبر وارد کنید'),
  phoneExt: z.string().trim().min(2, 'داخلی تلفن الزامی است').max(12),
  systemRole: userRoleEnum,
  primaryTitle: z.string().trim().min(2, 'عنوان شغلی الزامی است').max(80),
  bio: z.string().trim().max(500),
  officialJobDescription: z.string().trim().min(5, 'شرح شغل رسمی الزامی است').max(1000),
  joinDate: z.string().trim().min(8),
  age: z.coerce.number().int().min(18, 'سن باید بین ۱۸ تا ۸۰ باشد').max(80),
  avatarColor: z.string().trim().min(3).max(40),
  memberships: z
    .array(
      z.object({
        companyId: companyIdEnum,
        departmentId: z.string().min(1, 'انتخاب دپارتمان الزامی است'),
        roleTitle: z.string().trim().min(2, 'سمت در شرکت الزامی است').max(80),
        isPrimary: z.boolean(),
        activityNote: z.string().trim().max(180),
      }),
    )
    .min(1, 'حداقل یک عضویت شرکتی باید تعریف شود'),
});

export const profileUpdateSchema = z.object({
  bio: z.string().trim().min(4, 'بیوگرافی کوتاه وارد کنید').max(500),
  email: z.string().trim().email('ایمیل معتبر وارد کنید'),
  avatarColor: z.string().trim().min(3).max(40),
});

export const newsEventSchema = z.object({
  title: z.string().trim().min(4, 'عنوان رویداد الزامی است').max(120),
  summary: z.string().trim().min(10, 'خلاصه کوتاه الزامی است').max(260),
  content: z.string().trim().min(10, 'شرح کامل رویداد الزامی است').max(2000),
  year: z
    .string()
    .trim()
    .regex(/^14\d{2}$/, 'سال شمسی معتبر وارد کنید (مثلاً 1405)'),
  dateLabel: z.string().trim().min(3, 'تاریخ نمایشی الزامی است').max(40),
  location: z.string().trim().min(2, 'محل برگزاری الزامی است').max(80),
  eventType: z.enum(['گردهمایی', 'نمایشگاه', 'کنگره علمی', 'خبر سازمانی', 'آموزشی']),
  pharmaCategory: z.enum([
    'انکولوژی',
    'قلبی و عروقی',
    'اعصاب و روان',
    'ایمونولوژی',
    'عمومی و سازمانی',
  ]),
  companyId: z.union([companyIdEnum, z.literal('group')]),
  bannerTone: z.enum(['navy', 'ocean', 'sage', 'amber']),
  featured: z.boolean(),
  attendeesCount: z.coerce.number().int().min(0).max(50000),
});

export const courseSchema = z.object({
  title: z.string().trim().min(4, 'عنوان دوره الزامی است').max(120),
  description: z.string().trim().min(10, 'توضیحات دوره الزامی است').max(1000),
  category: z.enum(['probation', 'general', 'department', 'finance_matrix']),
  departmentTag: z.string().trim().min(2, 'نام دپارتمان یا حوزه الزامی است').max(60),
  instructor: z.string().trim().min(2, 'نام مدرس الزامی است').max(80),
  durationMinutes: z.coerce.number().int().min(5, 'حداقل ۵ دقیقه').max(3000),
  level: z.enum(['مقدماتی', 'متوسط', 'پیشرفته']),
  isMandatory: z.boolean(),
  isRestricted: z.boolean(),
});

export const sopSchema = z.object({
  code: z.string().trim().min(3, 'کد مدرک الزامی است').max(32),
  title: z.string().trim().min(4, 'عنوان مدرک الزامی است').max(120),
  category: z.enum([
    'SOP تضمین کیفیت',
    'فرم منابع انسانی',
    'روش اجرایی رگولاتوری',
    'فرم مالی و اداری',
  ]),
  version: z.string().trim().min(2, 'نسخه مدرک مثل Rev 01 الزامی است').max(20),
  approvalDate: z.string().trim().min(4, 'تاریخ تصویب الزامی است').max(30),
  ownerDepartment: z.string().trim().min(2, 'واحد مالک الزامی است').max(60),
  ownerName: z.string().trim().min(2, 'نام مسئول الزامی است').max(60),
  status: z.enum(['مصوب', 'در حال بازنگری', 'منقضی']),
  isPinned: z.boolean(),
  summary: z.string().trim().min(8, 'خلاصه هدف سند الزامی است').max(600),
  fileSizeLabel: z.string().trim().min(2).max(20),
});

export const candidateUpdateSchema = z.object({
  status: z.enum(['accepted', 'rejected', 'interviewing']),
  interviewNotes: z.string().trim().max(1000),
});

export const chatMessageSchema = z.object({
  text: z.string().trim().min(1, 'متن پیام نمی‌تواند خالی باشد').max(1500),
});

export const loginSchema = z.object({
  email: z.string().trim().email('ایمیل سازمانی معتبر وارد کنید'),
  password: z.string().min(4, 'رمز عبور حداقل ۴ کاراکتر است'),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type NewsEventInput = z.infer<typeof newsEventSchema>;
export type CourseInput = z.infer<typeof courseSchema>;
export type SopInput = z.infer<typeof sopSchema>;
export type CandidateUpdateInput = z.infer<typeof candidateUpdateSchema>;
