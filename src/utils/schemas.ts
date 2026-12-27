import { z } from 'zod';
import { getJalaliMonthMeta } from './jalali';
import { normalizePhoneDigits, toEnglishDigits } from './persian';

function isValidJalaliDateKey(value: string): boolean {
  const match = /^(14\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const { daysInMonth } = getJalaliMonthMeta(year, month);
  return day >= 1 && day <= daysInMonth;
}

const STRICT_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

const companyIdSchema = z.string().trim().min(2, 'انتخاب شرکت الزامی است').max(48);
const userRoleEnum = z.enum(['admin', 'manager', 'hr', 'employee']);

const normalizedNumericString = (value: unknown) =>
  typeof value === 'string' ? toEnglishDigits(value).trim() : value;

const normalizedYearSchema = z
  .preprocess(normalizedNumericString, z.string())
  .pipe(z.string().regex(/^14\d{2}$/, 'سال شمسی معتبر وارد کنید (مثلاً ۱۴۰۵ یا 1405)'));

const normalizedInt = (min: number, max: number, minMsg: string, maxMsg: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? toEnglishDigits(v).trim() : v),
    z.coerce.number().int('مقدار باید عدد صحیح باشد').min(min, minMsg).max(max, maxMsg),
  );

const optionalSafeUrl = z
  .string()
  .trim()
  .max(400)
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'لینک باید با https:// یا http:// شروع شود' },
  );

const optionalMobilePhoneSchema = z
  .preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' ? normalizePhoneDigits(v) : v),
    z.string().trim().optional(),
  )
  .refine((val) => !val || /^09\d{9}$/.test(val), {
    message: 'شماره تلفن همراه معتبر وارد کنید (مثلاً 09124564566)',
  });

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => v.replace(/^@+/, ''))
  .pipe(
    z
      .string()
      .min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد')
      .max(32, 'نام کاربری حداکثر ۳۲ کاراکتر است')
      .regex(
        /^[a-z0-9._-]+$/,
        'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه و خط تیره باشد',
      ),
  );

export const companyCreateSchema = z.object({
  nameFa: z.string().trim().min(2, 'نام فارسی شرکت الزامی است').max(60),
  nameEn: z.string().trim().min(2, 'نام انگلیسی شرکت الزامی است').max(60),
  code: z
    .string()
    .trim()
    .min(2, 'کد اختصاری (مثل AVN) الزامی است')
    .max(8)
    .transform((v) => v.toUpperCase()),
  establishedYear: normalizedYearSchema,
  headquarters: z.string().trim().min(2, 'شهر/آدرس دفتر مرکزی الزامی است').max(80),
  focusArea: z.string().trim().min(4, 'حوزه فعالیت را کوتاه وارد کنید').max(140),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'کد رنگ نامعتبر است'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'کد رنگ نامعتبر است'),
  iconKey: z.enum(['flask', 'pill', 'globe', 'building', 'shield', 'sparkles']),
});

export const departmentSchema = z.object({
  companyId: companyIdSchema,
  name: z.string().trim().min(2, 'نام دپارتمان باید حداقل ۲ کاراکتر باشد').max(80),
  code: z.string().trim().min(2, 'کد دپارتمان الزامی است').max(16),
  description: z.string().trim().min(4, 'توضیح کوتاه دپارتمان الزامی است').max(300),
  parentDepartmentId: z.string().nullable(),
  headEmployeeId: z.string().nullable(),
  colorTone: z.enum(['navy', 'blue', 'sage', 'amber', 'slate']),
  customFields: z.record(z.string(), z.string()).optional(),
});

export const employeeSchema = z.object({
  fullName: z.string().trim().min(2, 'نام و نام خانوادگی الزامی است').max(80),
  handle: handleSchema,
  email: z.union([z.literal(''), z.string().trim().email('ایمیل سازمانی معتبر وارد کنید')]),
  phoneExt: z
    .preprocess(normalizedNumericString, z.string())
    .pipe(z.string().max(16, 'داخلی تلفن حداکثر ۱۶ کاراکتر است')),
  directPhone: z.preprocess(
    (v) => (typeof v === 'string' ? toEnglishDigits(v).trim() : v),
    z.string().trim().max(24).optional(),
  ),
  mobilePhone: optionalMobilePhoneSchema,
  linkedinUrl: optionalSafeUrl,
  officeLocation: z.string().trim().max(80).optional(),
  systemRole: userRoleEnum,
  primaryTitle: z.string().trim().min(2, 'عنوان شغلی الزامی است').max(80),
  bio: z.string().trim().max(500),
  officialJobDescription: z.string().trim().min(5, 'شرح شغل رسمی الزامی است').max(1000),
  joinDate: z.string().trim().min(8),
  birthMonthDay: z.string().trim().max(20).optional(),
  educationLevel: z.enum(['دیپلم', 'کارشناسی', 'کارشناسی ارشد', 'دکتری/تخصصی']).optional(),
  age: normalizedInt(18, 80, 'سن باید بین ۱۸ تا ۸۰ باشد', 'سن باید بین ۱۸ تا ۸۰ باشد'),
  avatarColor: z.string().trim().min(3).max(40),
  avatarStyle: z.number().int().min(0).max(5).optional(),
  managerId: z.string().nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  languages: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  customFields: z.record(z.string(), z.string()).optional(),
  memberships: z
    .array(
      z.object({
        companyId: companyIdSchema,
        departmentId: z.string().min(1, 'انتخاب دپارتمان الزامی است'),
        roleTitle: z.string().trim().min(2, 'سمت در شرکت الزامی است').max(80),
        isPrimary: z.boolean(),
        activityNote: z.string().trim().max(180),
      }),
    )
    .min(1, 'حداقل یک عضویت شرکتی باید تعریف شود')
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      let hasPrimary = false;
      items.forEach((m, index) => {
        const key = `${m.companyId}:${m.departmentId}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, 'departmentId'],
            message: 'عضویت تکراری در یک دپارتمان و شرکت مجاز نیست',
          });
        }
        seen.add(key);
        if (m.isPrimary) hasPrimary = true;
      });
      if (!hasPrimary) {
        ctx.addIssue({
          code: 'custom',
          message: 'حداقل یک عضویت باید به‌عنوان فعالیت اصلی انتخاب شود',
        });
      }
    }),
});

export const profileUpdateSchema = z.object({
  handle: handleSchema,
  bio: z.string().trim().min(4, 'بیوگرافی کوتاه وارد کنید').max(500),
  email: z.string().trim().email('ایمیل معتبر وارد کنید'),
  directPhone: z.preprocess(
    (v) => (typeof v === 'string' ? toEnglishDigits(v).trim() : v),
    z.string().trim().max(24).optional(),
  ),
  mobilePhone: optionalMobilePhoneSchema,
  phoneExt: z
    .preprocess(normalizedNumericString, z.string())
    .pipe(z.string().min(2, 'داخلی تلفن الزامی است').max(16)),
  linkedinUrl: optionalSafeUrl,
  officeLocation: z.string().trim().max(80),
  skills: z.array(z.string().trim().min(1).max(40)).max(20),
  languages: z.array(z.string().trim().min(1).max(30)).max(10),
  avatarColor: z.string().trim().min(3).max(40),
  avatarStyle: z.number().int().min(0).max(5),
  avatarPhotoUrl: z.string().optional(),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(4, 'رمز فعلی را وارد کنید'),
    newPassword: z.string().min(8, 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد'),
    confirmPassword: z.string().min(8, 'تکرار رمز عبور الزامی است'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'رمز جدید و تکرار آن یکسان نیستند',
    path: ['confirmPassword'],
  });

export const newsEventSchema = z.object({
  title: z.string().trim().min(4, 'عنوان رویداد الزامی است').max(120),
  summary: z.string().trim().min(10, 'خلاصه کوتاه الزامی است').max(260),
  content: z.string().trim().min(10, 'شرح کامل رویداد الزامی است').max(2000),
  year: normalizedYearSchema,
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
  companyId: z.union([companyIdSchema, z.literal('group')]),
  bannerTone: z.enum(['navy', 'ocean', 'sage', 'amber']),
  featured: z.boolean(),
  attendeesCount: normalizedInt(0, 50000, 'تعداد حاضرین منفی مجاز نیست', 'حداکثر ۵۰,۰۰۰ نفر'),
});

export const courseSchema = z.object({
  title: z.string().trim().min(4, 'عنوان دوره الزامی است').max(120),
  description: z.string().trim().min(10, 'توضیحات دوره الزامی است').max(1000),
  category: z.enum(['probation', 'general', 'department', 'finance_matrix']),
  courseType: z.enum(['ویدیویی', 'متنی', 'وبینار', 'ترکیبی']),
  departmentTag: z.string().trim().min(2, 'نام دپارتمان یا حوزه الزامی است').max(60),
  targetCompanyId: z.union([companyIdSchema, z.literal('group')]),
  prerequisites: z.string().trim().max(240),
  instructor: z.string().trim().min(2, 'نام مدرس الزامی است').max(80),
  durationMinutes: normalizedInt(5, 3000, 'حداقل ۵ دقیقه', 'حداکثر ۳,۰۰۰ دقیقه'),
  level: z.enum(['مقدماتی', 'متوسط', 'پیشرفته']),
  expiryJalali: z.string().trim().max(20).optional(),
  videoUrl: optionalSafeUrl,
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
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.enum(['تخصصی', 'فوری', 'ذخیره استعداد'])).max(3),
  interviewNotes: z
    .string()
    .trim()
    .min(3, 'یادداشت ارزیابی باید حداقل ۳ کاراکتر باشد')
    .max(1000, 'حداکثر ۱۰۰۰ کاراکتر مجاز است'),
});

export const candidateCreateSchema = z.object({
  fullName: z.string().trim().min(3, 'نام و نام خانوادگی متقاضی الزامی است').max(80),
  targetRole: z.string().trim().min(2, 'موقعیت شغلی الزامی است').max(80),
  companyId: companyIdSchema,
  departmentName: z.string().trim().min(2, 'نام دپارتمان الزامی است').max(60),
  email: z.string().trim().email('ایمیل معتبر وارد کنید'),
  phone: z
    .preprocess((v) => (typeof v === 'string' ? normalizePhoneDigits(v) : v), z.string().trim())
    .pipe(z.string().regex(/^09\d{9}$/, 'شماره موبایل معتبر وارد کنید (مثلاً 09124564566)')),
  education: z.string().trim().min(2, 'مدرک تحصیلی الزامی است').max(80),
  experienceYears: normalizedInt(0, 50, 'سابقه منفی مجاز نیست', 'حداکثر ۵۰ سال'),
  skills: z.array(z.string().trim().min(1).max(40)).max(20),
  linkedinUrl: optionalSafeUrl,
});

export const candidateEvaluationSchema = z.object({
  evaluatorName: z.string().trim().min(2, 'نام ارزیاب الزامی است').max(80),
  evaluatorRole: z.string().trim().min(2).max(80),
  score: z.number().int().min(1, 'امتیاز بین ۱ تا ۵').max(5, 'امتیاز بین ۱ تا ۵'),
  decision: z.enum(['پیشنهاد جذب', 'ادامه مصاحبه', 'عدم تأیید']),
  note: z
    .string()
    .trim()
    .min(3, 'یادداشت ارزیابی حداقل ۳ کاراکتر است')
    .max(1000, 'حداکثر ۱۰۰۰ کاراکتر مجاز است'),
});

export const candidateImportSchema = z.object({
  fullName: z.string().trim().min(3, 'نام متقاضی الزامی است').max(80),
  targetRole: z.string().trim().min(2, 'موقعیت شغلی الزامی است').max(80),
  departmentName: z.string().trim().min(2, 'نام واحد الزامی است').max(60),
  companyId: companyIdSchema,
  email: z.string().trim().email('ایمیل معتبر وارد کنید'),
  phone: z.string().trim().min(6, 'شماره تماس معتبر وارد کنید').max(24),
  experienceYears: normalizedInt(0, 50, 'سابقه منفی مجاز نیست', 'حداکثر ۵۰ سال'),
  education: z.string().trim().min(2, 'مدرک تحصیلی الزامی است').max(80),
  status: z.enum(['accepted', 'rejected', 'interviewing']).default('interviewing'),
  customFields: z.record(z.string(), z.string()).optional(),
});

export const chatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'متن پیام نمی‌تواند خالی باشد')
    .max(1500, 'حداکثر ۱۵۰۰ کاراکتر برای هر پیام مجاز است'),
});

export const profilePostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(3, 'متن یادداشت باید حداقل ۳ کاراکتر باشد')
    .max(800, 'حداکثر ۸۰۰ کاراکتر مجاز است'),
});

export const postCommentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, 'متن دیدگاه باید حداقل ۲ کاراکتر باشد')
    .max(400, 'حداکثر ۴۰۰ کاراکتر مجاز است'),
});

export const challengeCommentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, 'متن نظر باید حداقل ۲ کاراکتر باشد')
    .max(400, 'حداکثر ۴۰۰ کاراکتر مجاز است'),
});

export const calendarEventSchema = z.object({
  title: z.string().trim().min(3, 'عنوان برنامه باید حداقل ۳ کاراکتر باشد').max(100),
  dateJalali: z
    .preprocess(normalizedNumericString, z.string())
    .pipe(
      z
        .string()
        .regex(
          /^14\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
          'تاریخ شمسی معتبر وارد کنید (مثلاً 1405-10-05)',
        ),
    ),
  timeLabel: z
    .preprocess(normalizedNumericString, z.string())
    .pipe(z.string().regex(/^\d{1,2}:\d{2}$/, 'ساعت معتبر وارد کنید (مثلاً 10:30)')),
  location: z.string().trim().min(2, 'محل برگزاری یا لینک را وارد کنید').max(80),
  description: z.string().trim().max(500),
  category: z.enum(['جلسه', 'کنگره و رویداد', 'ممیزی و کیفیت', 'شخصی', 'مناسبت']),
  scope: z.enum(['holding', 'company', 'department', 'personal']),
  companyId: z.union([companyIdSchema, z.literal('group')]),
  departmentName: z.string().trim().max(80).optional(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional(),
  reminder: z.enum(['none', '15m', '1h', '1d']).optional(),
  invitedEmployeeIds: z.array(z.string()).optional(),
  onlineMeetingUrl: optionalSafeUrl,
  isInterview: z.boolean().optional(),
});

export const drugRecordSchema = z.object({
  nameFa: z.string().trim().min(2, 'نام دارو الزامی است').max(100),
  genericName: z.string().trim().min(2, 'نام ژنریک انگلیسی الزامی است').max(100),
  therapeuticCategory: z.enum([
    'انکولوژی',
    'قلبی و عروقی',
    'اعصاب و روان',
    'ایمونولوژی',
    'عمومی و تخصصی',
  ]),
  drugType: z.enum(['تولیدی', 'وارداتی']),
  companyId: companyIdSchema,
  licenseCode: z.string().trim().min(4, 'کد پروانه الزامی است').max(32),
  dosageForm: z.string().trim().min(2, 'شکل دارویی الزامی است').max(40),
  status: z.enum(['فعال', 'در حال تمدید']),
  expiryJalali: z
    .preprocess(normalizedNumericString, z.string())
    .pipe(
      z
        .string()
        .regex(/^14\d{2}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/, 'فرمت تاریخ انقضا: 1408/06/15'),
    ),
  customFields: z.record(z.string(), z.string()).optional(),
});

export const aiConfigSchema = z.object({
  provider: z.enum(['openai', 'gemini', 'anthropic', 'local']),
  endpointUrl: z
    .string()
    .trim()
    .min(8, 'آدرس Endpoint معتبر وارد کنید')
    .refine((val) => val.startsWith('https://') || val.startsWith('http://localhost'), {
      message: 'Endpoint باید با https:// (یا http://localhost برای سرور داخلی) شروع شود',
    }),
  modelName: z.string().trim().min(2, 'نام مدل الزامی است').max(80),
  apiKey: z.string().trim().max(240),
});

export const attendanceRequestSchema = z
  .object({
    type: z.enum(['مرخصی روزانه', 'مرخصی ساعتی', 'مأموریت', 'اصلاح تردد']),
    startDateJalali: z
      .preprocess(
        (v) => (typeof v === 'string' ? toEnglishDigits(v).trim().replace(/\//g, '-') : v),
        z.string(),
      )
      .refine(
        isValidJalaliDateKey,
        'تاریخ شروع شمسی نامعتبر است (مثلاً 1405-10-05؛ روز ۳۱ برای نیمه دوم سال مجاز نیست)',
      ),
    endDateJalali: z
      .preprocess(
        (v) => (typeof v === 'string' ? toEnglishDigits(v).trim().replace(/\//g, '-') : v),
        z.string(),
      )
      .refine(
        isValidJalaliDateKey,
        'تاریخ پایان شمسی نامعتبر است (مثلاً 1405-10-05؛ روز ۳۱ برای نیمه دوم سال مجاز نیست)',
      ),
    startTime: z
      .preprocess(normalizedNumericString, z.string().optional())
      .refine(
        (v) => !v || STRICT_TIME_RE.test(v),
        'ساعت شروع معتبر وارد کنید (فرمت ۲۴ ساعته 00:00 تا 23:59)',
      ),
    endTime: z
      .preprocess(normalizedNumericString, z.string().optional())
      .refine(
        (v) => !v || STRICT_TIME_RE.test(v),
        'ساعت پایان معتبر وارد کنید (فرمت ۲۴ ساعته 00:00 تا 23:59)',
      ),
    reason: z.string().trim().min(4, 'توضیح یا دلیل درخواست حداقل ۴ کاراکتر است').max(400),
  })
  .refine((d) => d.endDateJalali >= d.startDateJalali, {
    message: 'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.',
    path: ['endDateJalali'],
  })
  .refine(
    (d) => {
      if (d.type !== 'مرخصی ساعتی' && d.type !== 'اصلاح تردد') return true;
      if (!d.startTime || !d.endTime) return false;
      return timeToMinutes(d.endTime) > timeToMinutes(d.startTime);
    },
    {
      message: 'برای درخواست ساعتی، ساعت پایان باید بعد از ساعت شروع باشد.',
      path: ['endTime'],
    },
  );

export const attendanceIntegrationSchema = z.object({
  vendor: z.enum(['پگاه‌سیستم', 'علم و صنعت', 'چارگون', 'کسرا', 'سفارشی / API']),
  webhookUrl: z
    .string()
    .trim()
    .min(8, 'آدرس Webhook یا API معتبر وارد کنید')
    .refine((val) => val.startsWith('https://') || val.startsWith('http://localhost'), {
      message: 'آدرس باید با https:// (یا http://localhost برای شبکه داخلی) شروع شود',
    }),
  apiKey: z.string().trim().max(240),
  enabled: z.boolean(),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, 'نام کاربری، ایمیل یا شماره تلفن را وارد کنید').max(120),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'نام کاربری، ایمیل یا شماره تلفن را وارد کنید').max(120),
  password: z.string().min(4, 'رمز عبور حداقل ۴ کاراکتر است'),
});

export type CompanyCreateInput = z.infer<typeof companyCreateSchema>;
export type DepartmentInput = z.infer<typeof departmentSchema>;
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type NewsEventInput = z.infer<typeof newsEventSchema>;
export type CourseInput = z.infer<typeof courseSchema>;
export type SopInput = z.infer<typeof sopSchema>;
export type CandidateUpdateInput = z.infer<typeof candidateUpdateSchema>;
export type CandidateCreateInput = z.infer<typeof candidateCreateSchema>;
export type CandidateEvaluationInput = z.infer<typeof candidateEvaluationSchema>;
export type CalendarEventInput = z.infer<typeof calendarEventSchema>;
export type DrugRecordInput = z.infer<typeof drugRecordSchema>;
export type AiConfigInput = z.infer<typeof aiConfigSchema>;
export type AttendanceRequestInput = z.infer<typeof attendanceRequestSchema>;
export type AttendanceIntegrationInput = z.infer<typeof attendanceIntegrationSchema>;
