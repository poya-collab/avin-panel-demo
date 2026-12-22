import type {
  Candidate,
  CandidateTag,
  Company,
  Course,
  CourseType,
  Employee,
  KnowledgeDocument,
  SopDocument,
} from '../types';
import { formatTodayIso } from '../utils/persian';

const EMPLOYEE_EXTRAS: Record<string, Partial<Employee>> = {
  'emp-01': {
    handle: 'a.radmehr',
    avatarStyle: 0,
    directPhone: '۰۲۱-۸۸۷۷۱۱۰۱',
    linkedinUrl: 'https://www.linkedin.com',
    skills: ['راهبری استراتژیک', 'حاکمیت شرکتی', 'GMP/GDP', 'توسعه سبد دارویی'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۵',
    managerId: null,
    leaveBalanceDays: 22,
    roleHistory: [
      { roleTitle: 'مدیرعامل گروه', companyName: 'گروه دارویی اوین', period: '۱۳۹۷ تاکنون' },
      { roleTitle: 'معاون عملیات تولید', companyName: 'اوین دارو', period: '۱۳۹۳–۱۳۹۷' },
    ],
  },
  'emp-02': {
    handle: 's.kazemi',
    avatarStyle: 1,
    directPhone: '۰۲۱-۸۸۷۷۱۱۲۴',
    linkedinUrl: 'https://www.linkedin.com',
    skills: ['تضمین کیفیت (QA)', 'CAPA', 'ممیزی داخلی GMP', 'کنترل مستندات SOP'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۳',
    managerId: 'emp-01',
    leaveBalanceDays: 18,
    roleHistory: [
      { roleTitle: 'مدیر تضمین کیفیت گروه', companyName: 'اوین دارو', period: '۱۳۹۹ تاکنون' },
      { roleTitle: 'مشاور ارشد GDP', companyName: 'دارو درمان پارس', period: '۱۴۰۱ تاکنون' },
    ],
  },
  'emp-03': {
    handle: 'n.farhadi',
    avatarStyle: 2,
    directPhone: '۰۲۱-۸۸۷۷۱۱۴۲',
    linkedinUrl: 'https://www.linkedin.com',
    skills: ['پرونده CTD/eCTD', 'رگولاتوری بین‌الملل', 'فارماکوویژیلانس'],
    languages: ['فارسی', 'انگلیسی', 'آلمانی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۳',
    managerId: 'emp-01',
    leaveBalanceDays: 16,
    roleHistory: [
      { roleTitle: 'مدیر رگولاتوری', companyName: 'اوین دارو', period: '۱۴۰۰ تاکنون' },
      { roleTitle: 'سرپرست ثبت دارو', companyName: 'دنیادارو سپهر', period: '۱۴۰۲ تاکنون' },
    ],
  },
  'emp-04': {
    handle: 'a.moradi',
    avatarStyle: 3,
    directPhone: '۰۲۱-۸۸۷۷۱۱۱۵',
    skills: ['فروش سازمانی', 'مذاکره کلان', 'توسعه بازار بیمارستانی'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۴',
    managerId: 'emp-01',
    leaveBalanceDays: 14,
    roleHistory: [
      { roleTitle: 'مدیر فروش و بازرگانی', companyName: 'اوین دارو', period: '۱۳۹۸ تاکنون' },
    ],
  },
  'emp-05': {
    handle: 'm.sharifi',
    avatarStyle: 4,
    directPhone: '۰۲۱-۸۸۷۷۱۲۰۳',
    skills: ['IFRS', 'بودجه‌بندی تلفیقی', 'تحلیل هزینه', 'مدیریت نقدینگی'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۲',
    managerId: 'emp-01',
    leaveBalanceDays: 20,
    roleHistory: [
      { roleTitle: 'مدیر مالی گروه', companyName: 'گروه دارویی اوین', period: '۱۴۰۰ تاکنون' },
    ],
  },
  'emp-06': {
    handle: 'e.noori',
    avatarStyle: 5,
    directPhone: '۰۲۱-۸۸۷۷۱۱۶۰',
    skills: ['جذب و استخدام', 'توسعه فرهنگ سازمانی', 'آکادمی و LMS', 'HRBP'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۲',
    managerId: 'emp-01',
    leaveBalanceDays: 19,
    roleHistory: [
      {
        roleTitle: 'مدیر منابع انسانی گروه',
        companyName: 'گروه دارویی اوین',
        period: '۱۴۰۰ تاکنون',
      },
    ],
  },
  'emp-07': {
    handle: 'p.rezvani',
    avatarStyle: 0,
    directPhone: '۰۲۱-۸۸۷۷۱۱۸۸',
    linkedinUrl: 'https://www.linkedin.com',
    skills: ['مارکتینگ علمی', 'مدیریت برند', 'رویداد و کنگره', 'برندینگ دیجیتال'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'ساختمان مرکزی، طبقه ۴',
    managerId: 'emp-04',
    leaveBalanceDays: 17,
    roleHistory: [
      {
        roleTitle: 'مدیر مارکتینگ و ارتباطات علمی',
        companyName: 'گروه دارویی اوین',
        period: '۱۴۰۵ تاکنون',
      },
    ],
  },
  'emp-08': {
    handle: 'f.tavakoli',
    avatarStyle: 2,
    directPhone: '۰۲۱-۸۸۷۷۱۲۱۵',
    skills: ['فروش بیمارستانی', 'مناقصات دانشگاهی', 'مدیریت تیم علمی'],
    languages: ['فارسی'],
    officeLocation: 'دفتر بلوار کشاورز، طبقه ۲',
    managerId: 'emp-04',
    leaveBalanceDays: 15,
  },
  'emp-09': {
    handle: 'n.soleimani',
    avatarStyle: 1,
    directPhone: '۰۲۱-۸۸۷۷۱۲۳۱',
    skills: ['حسابداری ارزی', 'گزارش‌های بودجه', 'Excel پیشرفته'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'دفتر بلوار کشاورز، طبقه ۳',
    managerId: 'emp-05',
    leaveBalanceDays: 21,
  },
  'emp-10': {
    handle: 'k.bahrami',
    avatarStyle: 3,
    directPhone: '۰۲۱-۸۸۷۷۱۲۴۰',
    skills: ['مجوز واردات', 'کنترل برچسب‌گذاری', 'رگولاتوری'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'دفتر بلوار کشاورز، طبقه ۳',
    managerId: 'emp-03',
    leaveBalanceDays: 14,
  },
  'emp-11': {
    handle: 'm.akbari',
    avatarStyle: 4,
    directPhone: '۰۲۱-۸۸۷۷۱۳۱۱',
    skills: ['ارزیابی تأمین‌کننده', 'زنجیره سرد', 'کنترل عدم انطباق'],
    languages: ['فارسی', 'انگلیسی'],
    officeLocation: 'دفتر سعادت‌آباد، طبقه ۴',
    managerId: 'emp-02',
    leaveBalanceDays: 16,
  },
  'emp-12': {
    handle: 's.heydari',
    avatarStyle: 5,
    directPhone: '۰۲۱-۸۸۷۷۱۳۲۵',
    skills: ['بازرگانی خارجی', 'حمل بین‌الملل', 'پیش‌بینی تقاضا'],
    languages: ['فارسی', 'انگلیسی', 'ترکی'],
    officeLocation: 'دفتر سعادت‌آباد، طبقه ۲',
    managerId: 'emp-04',
    leaveBalanceDays: 24,
  },
};

export function enrichCompanies(
  companies: Array<
    Omit<Company, 'code' | 'monogram' | 'iconKey' | 'primaryColor' | 'accentColor' | 'logoPath'>
  >,
): Company[] {
  const meta: Record<
    string,
    Pick<Company, 'code' | 'monogram' | 'iconKey' | 'primaryColor' | 'accentColor' | 'logoPath'>
  > = {
    'avin-darou': {
      code: 'AVN',
      monogram: 'AD',
      iconKey: 'flask',
      primaryColor: '#1E3A8A',
      accentColor: '#4F46E5',
      logoPath: './logos/avin-darou.jpg',
    },
    'darou-darman-pars': {
      code: 'DDP',
      monogram: 'DDP',
      iconKey: 'pill',
      primaryColor: '#0369A1',
      accentColor: '#0D9488',
      logoPath: null,
    },
    'donya-darou-sepehr': {
      code: 'DDS',
      monogram: 'DDS',
      iconKey: 'globe',
      primaryColor: '#065F46',
      accentColor: '#10B981',
      logoPath: null,
    },
  };
  return companies.map((c) => ({
    ...c,
    ...(meta[c.id] ?? {
      code: c.id.slice(0, 3).toUpperCase(),
      monogram: c.id.slice(0, 3).toUpperCase(),
      iconKey: 'building' as const,
      primaryColor: '#0F172A',
      accentColor: '#0284C7',
      logoPath: null,
    }),
  }));
}

export function enrichEmployees(
  base: Array<
    Omit<
      Employee,
      | 'handle'
      | 'skills'
      | 'languages'
      | 'officeLocation'
      | 'managerId'
      | 'roleHistory'
      | 'personalDocuments'
      | 'leaveBalanceDays'
      | 'notificationPrefs'
    >
  >,
): Employee[] {
  return base.map((e, idx) => {
    const extra = EMPLOYEE_EXTRAS[e.id] ?? {};
    const emailPrefix = e.email.split('@')[0] ?? `user${idx + 1}`;
    return {
      ...e,
      email: e.email,
      handle: extra.handle ?? emailPrefix,
      avatarStyle: extra.avatarStyle ?? idx % 6,
      directPhone: extra.directPhone ?? `۰۲۱-۸۸۷۷۱${100 + idx}`,
      linkedinUrl: extra.linkedinUrl,
      skills: extra.skills ?? ['تخصص صنعت دارو', 'همکاری تیمی'],
      languages: extra.languages ?? ['فارسی', 'انگلیسی'],
      officeLocation: extra.officeLocation ?? 'ساختمان مرکزی گروه اوین',
      managerId: extra.managerId ?? (e.id === 'emp-01' ? null : 'emp-01'),
      roleHistory: extra.roleHistory ?? [
        { roleTitle: e.primaryTitle, companyName: 'گروه دارویی اوین', period: 'همکار فعال' },
      ],
      personalDocuments: [
        {
          id: `doc-${e.id}-1`,
          name: 'حکم-همکاری-و-شرح-شغل.pdf',
          sizeBytes: 185000,
          sizeLabel: '۱۸۱ KB',
          mimeType: 'application/pdf',
          uploadDate: formatTodayIso(),
          category: 'profile',
        },
      ],
      leaveBalanceDays: extra.leaveBalanceDays ?? 18,
      notificationPrefs: {
        birthdayAlerts: true,
        courseReminders: true,
        chatSound: true,
        calendarEmails: true,
      },
    };
  });
}

export function enrichCourses(
  base: Array<Omit<Course, 'courseType' | 'targetCompanyId' | 'prerequisites' | 'attachments'>>,
): Course[] {
  const types: CourseType[] = [
    'ویدیویی',
    'وبینار',
    'ترکیبی',
    'ویدیویی',
    'ترکیبی',
    'متنی',
    'ویدیویی',
    'وبینار',
  ];
  return base.map((c, idx) => ({
    ...c,
    courseType: types[idx % types.length],
    targetCompanyId: idx === 4 ? 'avin-darou' : idx === 5 ? 'donya-darou-sepehr' : 'group',
    prerequisites: idx >= 4 ? 'گذراندن دوره‌های الزامی بدو استخدام (GMP/GDP)' : 'ندارد',
    expiryJalali: c.isMandatory ? '1406/12/29' : undefined,
    videoUrl:
      idx === 0
        ? 'https://www.aparat.com/v/sampleavin1'
        : idx === 2
          ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
          : undefined,
    attachments: [
      {
        id: `catt-${c.id}`,
        name: `جزوه-آموزشی-${c.id}.pdf`,
        sizeBytes: 342000,
        sizeLabel: '۳۳۴ KB',
        mimeType: 'application/pdf',
        uploadDate: c.publishedDate,
        category: 'course',
      },
    ],
  }));
}

export function enrichSops(base: Array<Omit<SopDocument, 'attachments'>>): SopDocument[] {
  return base.map((s) => ({
    ...s,
    attachments: [
      {
        id: `satt-${s.id}`,
        name: `${s.code}-${s.version.replace(/\s+/g, '')}.pdf`,
        sizeBytes: 245000,
        sizeLabel: s.fileSizeLabel,
        mimeType: 'application/pdf',
        uploadDate: formatTodayIso(),
        category: 'sop',
      },
    ],
  }));
}

export function enrichCandidates(
  base: Array<
    Omit<
      Candidate,
      'email' | 'phone' | 'skills' | 'rating' | 'tags' | 'statusHistory' | 'resumeFile'
    >
  >,
): Candidate[] {
  const tagsMap: Record<string, CandidateTag[]> = {
    'cand-01': ['تخصصی', 'فوری'],
    'cand-02': ['تخصصی'],
    'cand-03': ['فوری'],
    'cand-04': ['ذخیره استعداد'],
    'cand-05': ['تخصصی', 'ذخیره استعداد'],
  };
  const skillsMap: Record<string, string[]> = {
    'cand-01': ['GMP', 'CAPA', 'ممیزی داخلی', 'تضمین کیفیت'],
    'cand-02': ['CTD', 'رگولاتوری', 'مکاتبات نظارتی'],
    'cand-03': ['نماینده علمی', 'قلبی و عروقی', 'مذاکره'],
    'cand-04': ['حسابداری صنعتی', 'Excel', 'بهای تمام‌شده'],
    'cand-05': ['برندینگ دارویی', 'کنگره علمی', 'محتوای پزشکی'],
  };
  const ratingsMap: Record<string, number> = {
    'cand-01': 5,
    'cand-02': 4,
    'cand-03': 4,
    'cand-04': 2,
    'cand-05': 5,
  };
  return base.map((c, idx) => ({
    ...c,
    email: `candidate.${idx + 1}@applicant.example`,
    phone: `۰۹۱۲-۰۰۰-۱۰${idx + 1}۰`,
    skills: skillsMap[c.id] ?? ['تخصص مرتبط'],
    linkedinUrl: idx % 2 === 0 ? 'https://www.linkedin.com' : undefined,
    portfolioUrl: idx === 4 ? 'https://avin-pharma.example' : undefined,
    rating: ratingsMap[c.id] ?? 3,
    tags: tagsMap[c.id] ?? ['تخصصی'],
    resumeFile: {
      id: `res-${c.id}`,
      name: `CV-${c.id}.pdf`,
      sizeBytes: 280000,
      sizeLabel: '۲۷۳ KB',
      mimeType: 'application/pdf',
      uploadDate: '2026-12-10',
      category: 'resume',
    },
    statusHistory: [
      {
        id: `hist-${c.id}-1`,
        status: 'interviewing',
        note: 'ثبت اولیه رزومه و بررسی توسط منابع انسانی',
        changedBy: 'الهام نوری',
        changedAt: c.appliedDate,
      },
      ...(c.status !== 'interviewing'
        ? [
            {
              id: `hist-${c.id}-2`,
              status: c.status,
              note: c.interviewNotes,
              changedBy: c.reviewerName,
              changedAt: '۱۴۰۵/۱۰/۰۱',
            },
          ]
        : []),
    ],
  }));
}

export function createSeedKnowledgeDocs(): KnowledgeDocument[] {
  return [
    {
      id: 'kb-01',
      fileName: 'QA-SOP-014-Change-Control-Rev03.pdf',
      sizeLabel: '۶۲۰ KB',
      fileType: 'PDF',
      uploadDate: '2026-12-12',
      status: 'آماده',
      enabledAssistantIds: ['ai-qa'],
    },
    {
      id: 'kb-02',
      fileName: 'راهنمای-سیاست‌های-فروش-و-پخش-۱۴۰۵.docx',
      sizeLabel: '۳۹۰ KB',
      fileType: 'DOCX',
      uploadDate: '2026-12-08',
      status: 'آماده',
      enabledAssistantIds: ['ai-sales'],
    },
    {
      id: 'kb-03',
      fileName: 'منشور-فرهنگ-سازمانی-و-آنبوردینگ.pdf',
      sizeLabel: '۴۱۰ KB',
      fileType: 'PDF',
      uploadDate: '2026-11-25',
      status: 'آماده',
      enabledAssistantIds: ['ai-hr', 'ai-qa'],
    },
  ];
}
