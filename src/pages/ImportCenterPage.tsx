import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pill,
  ShieldAlert,
  UploadCloud,
  UserCheck,
  Users,
} from 'lucide-react';
import type { PortalDatabase, UserRole } from '../types';
import { academyService } from '../services/academyService';
import { orgService } from '../services/orgService';
import { portfolioService } from '../services/portfolioService';
import {
  canAccessDataImport,
  canAccessResumeBank,
  type PermissionOverrides,
} from '../utils/permissions';
import { formatNumberFa, toPersianDigits } from '../utils/persian';
import {
  candidateImportSchema,
  departmentSchema,
  drugRecordSchema,
  employeeSchema,
} from '../utils/schemas';
import { Badge } from '../components/ui/Badge';

interface ImportCenterPageProps {
  db: PortalDatabase;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  actorName: string;
  onNotify: (msg: string) => void;
}

type ImportTarget = 'employees' | 'drugs' | 'departments' | 'candidates';

interface FieldSpec {
  key: string;
  label: string;
  required: boolean;
  aliases: string[];
}

const TARGET_MODULES: Array<{
  id: ImportTarget;
  title: string;
  subtitle: string;
  icon: typeof Users;
  fields: FieldSpec[];
  sampleRow: Record<string, string | number>;
}> = [
  {
    id: 'employees',
    title: 'پرسنل و ایمیل‌ها',
    subtitle: 'افزودن گروهی همکاران به شرکت و دپارتمان مشخص',
    icon: Users,
    fields: [
      {
        key: 'fullName',
        label: 'نام و نام خانوادگی',
        required: true,
        aliases: ['نام', 'name', 'fullname', 'full_name'],
      },
      {
        key: 'handle',
        label: 'نام کاربری (handle)',
        required: true,
        aliases: ['handle', 'username', 'نام کاربری', 'یوزرنیم'],
      },
      { key: 'email', label: 'ایمیل سازمانی', required: true, aliases: ['email', 'ایمیل', 'mail'] },
      {
        key: 'primaryTitle',
        label: 'عنوان شغلی',
        required: true,
        aliases: ['title', 'role', 'سمت', 'عنوان شغلی'],
      },
      {
        key: 'phoneExt',
        label: 'داخلی',
        required: true,
        aliases: ['ext', 'phone', 'داخلی', 'تلفن'],
      },
      { key: 'age', label: 'سن', required: true, aliases: ['age', 'سن'] },
      {
        key: 'companyId',
        label: 'شناسه شرکت',
        required: false,
        aliases: ['company', 'companyid', 'شرکت'],
      },
      {
        key: 'departmentId',
        label: 'شناسه دپارتمان',
        required: false,
        aliases: ['department', 'departmentid', 'دپارتمان', 'واحد'],
      },
    ],
    sampleRow: {
      fullName: 'رضا تهرانی',
      handle: 'r.tehrani',
      email: 'r.tehrani@avin-pharma.example',
      primaryTitle: 'کارشناس فروش بیمارستانی',
      phoneExt: '195',
      age: 32,
      companyId: 'avin-darou',
      departmentId: 'dept-ad-sales',
    },
  },
  {
    id: 'drugs',
    title: 'سبد دارویی و مجوزها',
    subtitle: 'ورود اطلاعات داروهای تولیدی و وارداتی با کد پروانه',
    icon: Pill,
    fields: [
      {
        key: 'nameFa',
        label: 'نام فارسی دارو',
        required: true,
        aliases: ['name', 'namefa', 'نام دارو'],
      },
      { key: 'genericName', label: 'نام ژنریک', required: true, aliases: ['generic', 'نام ژنریک'] },
      {
        key: 'therapeuticCategory',
        label: 'دسته درمانی',
        required: true,
        aliases: ['category', 'دسته درمانی'],
      },
      { key: 'drugType', label: 'نوع (تولیدی/وارداتی)', required: true, aliases: ['type', 'نوع'] },
      {
        key: 'companyId',
        label: 'شناسه شرکت مالک',
        required: true,
        aliases: ['company', 'companyid', 'شرکت'],
      },
      {
        key: 'licenseCode',
        label: 'کد پروانه',
        required: true,
        aliases: ['license', 'code', 'کد پروانه'],
      },
      {
        key: 'dosageForm',
        label: 'شکل دارویی',
        required: true,
        aliases: ['form', 'dosage', 'شکل دارویی'],
      },
      {
        key: 'status',
        label: 'وضعیت (فعال/در حال تمدید)',
        required: true,
        aliases: ['status', 'وضعیت'],
      },
      {
        key: 'expiryJalali',
        label: 'تاریخ انقضا (1408/06/15)',
        required: true,
        aliases: ['expiry', 'انقضا'],
      },
    ],
    sampleRow: {
      nameFa: 'اوین‌ویتال ۵۰',
      genericName: 'AvinVital 50mg',
      therapeuticCategory: 'عمومی و تخصصی',
      drugType: 'تولیدی',
      companyId: 'avin-darou',
      licenseCode: 'AVN-IRC-9910',
      dosageForm: 'قرص روکش‌دار',
      status: 'فعال',
      expiryJalali: '1408/06/15',
    },
  },
  {
    id: 'departments',
    title: 'دپارتمان‌ها',
    subtitle: 'ایجاد ساختار واحدهای سازمانی در شرکت‌های تابعه',
    icon: Building2,
    fields: [
      {
        key: 'companyId',
        label: 'شناسه شرکت',
        required: true,
        aliases: ['company', 'companyid', 'شرکت'],
      },
      {
        key: 'name',
        label: 'نام دپارتمان',
        required: true,
        aliases: ['name', 'دپارتمان', 'نام واحد'],
      },
      { key: 'code', label: 'کد واحد', required: true, aliases: ['code', 'کد'] },
      {
        key: 'description',
        label: 'شرح مأموریت',
        required: true,
        aliases: ['description', 'desc', 'توضیح'],
      },
    ],
    sampleRow: {
      companyId: 'avin-darou',
      name: 'واحد تحقیق و توسعه (R&D)',
      code: 'AD-RND',
      description: 'پژوهش و فرمولاسیون داروهای نوین تخصصی',
    },
  },
  {
    id: 'candidates',
    title: 'رزومه‌ها',
    subtitle: 'افزودن گروهی متقاضیان به بانک رزومه',
    icon: UserCheck,
    fields: [
      {
        key: 'fullName',
        label: 'نام متقاضی',
        required: true,
        aliases: ['name', 'fullname', 'نام'],
      },
      {
        key: 'targetRole',
        label: 'موقعیت شغلی',
        required: true,
        aliases: ['role', 'position', 'موقعیت'],
      },
      {
        key: 'departmentName',
        label: 'واحد مربوطه',
        required: true,
        aliases: ['department', 'واحد'],
      },
      {
        key: 'companyId',
        label: 'شناسه شرکت',
        required: true,
        aliases: ['company', 'companyid', 'شرکت'],
      },
      { key: 'email', label: 'ایمیل', required: true, aliases: ['email', 'ایمیل'] },
      { key: 'phone', label: 'شماره تماس', required: true, aliases: ['phone', 'موبایل', 'تلفن'] },
      {
        key: 'experienceYears',
        label: 'سابقه (سال)',
        required: true,
        aliases: ['exp', 'experience', 'سابقه'],
      },
      { key: 'education', label: 'مدرک تحصیلی', required: true, aliases: ['education', 'تحصیلات'] },
    ],
    sampleRow: {
      fullName: 'شیدا موسوی',
      targetRole: 'کارشناس رگولاتوری',
      departmentName: 'رگولاتوری',
      companyId: 'donya-darou-sepehr',
      email: 'sh.mousavi@applicant.example',
      phone: '09120004412',
      experienceYears: 3,
      education: 'دکترای داروسازی',
    },
  },
];

export function ImportCenterPage({
  db,
  activeRole,
  permissionOverrides,
  actorName,
  onNotify,
}: ImportCenterPageProps) {
  const canImport = canAccessDataImport(activeRole, permissionOverrides);
  const canExportResumes = canAccessResumeBank(activeRole, permissionOverrides);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [target, setTarget] = useState<ImportTarget>('employees');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parseError, setParseError] = useState('');
  const [commitReport, setCommitReport] = useState<{
    inserted: number;
    failures: Array<{ rowNumber: number; summary: string; reason: string }>;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const moduleSpec = TARGET_MODULES.find((m) => m.id === target) ?? TARGET_MODULES[0];

  const handleDownloadTemplate = (spec = moduleSpec) => {
    const ws = XLSX.utils.json_to_sheet([spec.sampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `avin-template-${spec.id}.xlsx`);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setParseError('');
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) throw new Error('فایل اکسل فاقد شیت معتبر است.');
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) throw new Error('هیچ ردیف داده‌ای در فایل یافت نشد.');
      const detectedHeaders = Object.keys(rows[0] ?? {});

      // Auto-match columns by key or Persian/English alias
      const autoMap: Record<string, string> = {};
      moduleSpec.fields.forEach((field) => {
        const matched = detectedHeaders.find((h) => {
          const norm = h.trim().toLowerCase();
          return (
            norm === field.key.toLowerCase() ||
            norm === field.label.toLowerCase() ||
            field.aliases.some((a) => norm.includes(a.toLowerCase()))
          );
        });
        if (matched) autoMap[field.key] = matched;
      });

      setFileName(file.name);
      setHeaders(detectedHeaders);
      setRawRows(rows);
      setMapping(autoMap);
      setCommitReport(null);
      setStep(3);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'خطا در خواندن فایل اکسل / CSV');
    }
  };

  const validatedRows = useMemo(() => {
    const resolveCompanyId = (raw: unknown, fallbackId: string): string => {
      const val = String(raw ?? '').trim();
      if (!val) return fallbackId;
      const lower = val.toLowerCase();
      const matched = db.companies.find(
        (c) =>
          c.id.toLowerCase() === lower ||
          c.code.toLowerCase() === lower ||
          c.nameFa.trim() === val ||
          c.shortName.trim() === val ||
          c.nameEn.toLowerCase() === lower ||
          c.nameFa.includes(val),
      );
      return matched?.id ?? val;
    };

    const resolveDepartmentId = (raw: unknown, companyId: string): string => {
      const val = String(raw ?? '').trim();
      const companyDepts = db.departments.filter((d) => d.companyId === companyId);
      if (!val) return companyDepts[0]?.id ?? '';
      const lower = val.toLowerCase();
      const matchInCompany = companyDepts.find(
        (d) =>
          d.id.toLowerCase() === lower ||
          d.code.toLowerCase() === lower ||
          d.name.trim() === val ||
          d.name.includes(val),
      );
      if (matchInCompany) return matchInCompany.id;
      const anyMatch = db.departments.find(
        (d) =>
          d.id.toLowerCase() === lower || d.code.toLowerCase() === lower || d.name.trim() === val,
      );
      return anyMatch?.id ?? val;
    };

    return rawRows.map((row, index) => {
      const mapped: Record<string, unknown> = {};
      moduleSpec.fields.forEach((f) => {
        const col = mapping[f.key];
        mapped[f.key] = col ? row[col] : '';
      });

      const defaultCompanyId = db.companies[0]?.id ?? 'avin-darou';
      const resolvedCompanyId = resolveCompanyId(mapped.companyId, defaultCompanyId);

      if (target === 'employees') {
        const companyId = resolvedCompanyId;
        const departmentId = resolveDepartmentId(mapped.departmentId, companyId);
        const res = employeeSchema.safeParse({
          fullName: String(mapped.fullName ?? ''),
          handle: String(mapped.handle ?? ''),
          email: String(mapped.email ?? ''),
          phoneExt: String(mapped.phoneExt ?? '100'),
          systemRole: 'employee',
          primaryTitle: String(mapped.primaryTitle ?? ''),
          bio: 'عضو ثبت‌شده در ساختار گروه دارویی اوین',
          officialJobDescription: `انجام وظایف تخصصی در سمت ${String(mapped.primaryTitle ?? '')}`,
          joinDate: new Date().toISOString().slice(0, 10),
          age: mapped.age || 30,
          avatarColor: 'bg-slate-800 text-white',
          memberships: [
            {
              companyId,
              departmentId,
              roleTitle: String(mapped.primaryTitle ?? 'کارشناس'),
              isPrimary: true,
              activityNote: 'ثبت گروهی',
            },
          ],
        });
        return {
          index,
          mapped,
          valid: res.success,
          data: res.success ? res.data : null,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      if (target === 'drugs') {
        const res = drugRecordSchema.safeParse({
          ...mapped,
          companyId: resolvedCompanyId,
        });
        return {
          index,
          mapped,
          valid: res.success,
          data: res.success ? res.data : null,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      if (target === 'departments') {
        const res = departmentSchema.safeParse({
          companyId: resolvedCompanyId,
          name: String(mapped.name ?? ''),
          code: String(mapped.code ?? ''),
          description: String(mapped.description ?? ''),
          parentDepartmentId: null,
          headEmployeeId: null,
          colorTone: 'blue',
        });
        return {
          index,
          mapped,
          valid: res.success,
          data: res.success ? res.data : null,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      const res = candidateImportSchema.safeParse({
        ...mapped,
        companyId: resolvedCompanyId,
        status: 'interviewing',
      });
      return {
        index,
        mapped,
        valid: res.success,
        data: res.success ? res.data : null,
        error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
      };
    });
  }, [rawRows, moduleSpec.fields, mapping, target, db.companies, db.departments]);

  const validCount = validatedRows.filter((r) => r.valid).length;
  const invalidCount = validatedRows.length - validCount;

  const handleCommit = () => {
    let inserted = 0;
    const failures: Array<{ rowNumber: number; summary: string; reason: string }> = [];
    validatedRows.forEach((row) => {
      const summary =
        Object.values(row.mapped)
          .filter((v) => String(v).trim() !== '')
          .slice(0, 3)
          .join(' • ') || `ردیف ${row.index + 1}`;

      if (!row.valid || !row.data) {
        failures.push({
          rowNumber: row.index + 1,
          summary,
          reason: row.error || 'خطای اعتبارسنجی اطلاعات',
        });
        return;
      }
      try {
        if (target === 'employees') {
          orgService.addEmployee(
            row.data as Parameters<typeof orgService.addEmployee>[0],
            activeRole,
          );
        } else if (target === 'drugs') {
          portfolioService.addDrug(
            row.data as Parameters<typeof portfolioService.addDrug>[0],
            activeRole,
            permissionOverrides,
          );
        } else if (target === 'departments') {
          orgService.addDepartment(row.data as Parameters<typeof orgService.addDepartment>[0]);
        } else {
          academyService.importCandidate(row.data as Record<string, unknown>, actorName);
        }
        inserted += 1;
      } catch (err) {
        failures.push({
          rowNumber: row.index + 1,
          summary,
          reason:
            err instanceof Error ? err.message : 'رد شده به دلیل خطای سامانه یا محدودیت دسترسی',
        });
      }
    });
    setCommitReport({ inserted, failures });
    onNotify(
      `${formatNumberFa(inserted)} ردیف معتبر با موفقیت ثبت شد (${formatNumberFa(failures.length)} ردیف رد شد).`,
    );
    setRawRows([]);
    setHeaders([]);
    setFileName('');
    setStep(1);
  };

  const handleExport = (kind: 'employees' | 'drugs' | 'candidates') => {
    if (kind === 'employees') {
      const rows = db.employees.map((e) => ({
        نام: e.fullName,
        نام_کاربری: `@${e.handle}`,
        ایمیل: e.email,
        سمت: e.primaryTitle,
        داخلی: e.phoneExt,
        سن: e.age,
        تحصیلات: e.educationLevel,
        جنسیت: e.gender,
        تأهل: e.maritalStatus,
        مانده_مرخصی: e.leaveBalanceDays,
        شرکت‌ها: e.memberships.map((m) => m.companyId).join(', '),
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Employees');
      XLSX.writeFile(wb, 'avin-employees-export.xlsx');
      onNotify('فایل اکسل فهرست پرسنل دریافت شد.');
      return;
    }
    if (kind === 'drugs') {
      const rows = db.drugPortfolio.map((d) => ({
        نام_فارسی: d.nameFa,
        نام_ژنریک: d.genericName,
        دسته_درمانی: d.therapeuticCategory,
        نوع: d.drugType,
        شرکت: d.companyId,
        کد_پروانه: d.licenseCode,
        شکل_دارویی: d.dosageForm,
        وضعیت: d.status,
        تاریخ_انقضا: d.expiryJalali,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Portfolio');
      XLSX.writeFile(wb, 'avin-portfolio-export.xlsx');
      onNotify('فایل اکسل سبد دارویی دریافت شد.');
      return;
    }
    if (!canExportResumes) {
      onNotify('دسترسی خروجی رزومه‌ها مخصوص مدیران و منابع انسانی است.');
      return;
    }
    const rows = db.candidates.map((c) => ({
      نام_متقاضی: c.fullName,
      موقعیت_شغلی: c.targetRole,
      واحد: c.departmentName,
      شرکت: c.companyId,
      ایمیل: c.email,
      تماس: c.phone,
      سابقه_سال: c.experienceYears,
      تحصیلات: c.education,
      وضعیت: c.status,
      امتیاز: c.rating,
      یادداشت: c.interviewNotes,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Resumes');
    XLSX.writeFile(wb, 'avin-resumes-export.xlsx');
    onNotify('فایل اکسل بانک رزومه دریافت شد.');
  };

  if (!canImport) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50/70 px-6 py-16 text-center">
        <ShieldAlert className="mb-3 h-10 w-10 text-amber-700" />
        <h2 className="text-base font-bold text-slate-900">
          دسترسی محدود به مرکز ورود و خروجی اطلاعات
        </h2>
        <p className="mt-1 max-w-md text-xs leading-6 text-slate-600">
          فقط نقش‌های «مدیر سیستم»، «مدیر ارشد» و «منابع انسانی» مجاز به ورود و خروجی فایل‌های اکسل
          و CSV هستند.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Excel Export Strip */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              خروجی اکسل (Export .xlsx)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              دریافت فوری داده‌های به‌روز سامانه در قالب استاندارد اکسل
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExport('employees')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-sky-300 hover:bg-sky-50 hover:text-blue-900"
            >
              <Download className="h-3.5 w-3.5 text-blue-900" />
              خروجی پرسنل ({formatNumberFa(db.employees.length)})
            </button>
            <button
              type="button"
              onClick={() => handleExport('drugs')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
            >
              <Download className="h-3.5 w-3.5 text-emerald-700" />
              خروجی سبد دارویی ({formatNumberFa(db.drugPortfolio.length)})
            </button>
            {canExportResumes && (
              <button
                type="button"
                onClick={() => handleExport('candidates')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
              >
                <Download className="h-3.5 w-3.5 text-amber-700" />
                خروجی رزومه‌ها ({formatNumberFa(db.candidates.length)})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Inline Commit Report (shows exact reason per skipped/rejected row) */}
      {commitReport && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <Badge tone="sage">{formatNumberFa(commitReport.inserted)} ردیف ثبت شد</Badge>
              {commitReport.failures.length > 0 && (
                <Badge tone="amber">
                  {formatNumberFa(commitReport.failures.length)} ردیف ثبت نشد
                </Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCommitReport(null)}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
            >
              بستن گزارش
            </button>
          </div>
          {commitReport.failures.length > 0 && (
            <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-amber-200 bg-amber-50/50 p-3">
              {commitReport.failures.map((f) => (
                <div
                  key={`${f.rowNumber}-${f.summary}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                >
                  <span className="font-bold text-slate-800">
                    ردیف {toPersianDigits(f.rowNumber)}: {f.summary}
                  </span>
                  <span className="font-medium text-red-700">{f.reason}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
        {[
          { num: 1, title: 'انتخاب ماژول مقصد' },
          { num: 2, title: 'بارگذاری Excel / CSV' },
          { num: 3, title: 'نگاشت ستون و تأیید' },
        ].map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={s.num === 3 && rawRows.length === 0}
              onClick={() => setStep(s.num as 1 | 2 | 3)}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-45 ${
                active
                  ? 'bg-slate-900 text-white'
                  : done
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-slate-50 text-slate-600'
              }`}
            >
              <span className="tabular-nums">{toPersianDigits(s.num)}</span>
              <span className="hidden sm:inline">{s.title}</span>
            </button>
          );
        })}
      </div>

      {/* Step 1: Module Selection */}
      {step === 1 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">ماژول مقصد را انتخاب کنید</h2>
          <p className="mt-1 text-xs text-slate-500">
            پردازش فایل‌ها به‌صورت محلی و ایمن با اعتبارسنجی Zod انجام می‌شود.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {TARGET_MODULES.map((mod) => {
              const Icon = mod.icon;
              const selected = target === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setTarget(mod.id)}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-right transition ${
                    selected
                      ? 'border-blue-900 bg-sky-50/70 ring-2 ring-blue-900/10'
                      : 'border-slate-200 bg-white hover:border-sky-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        selected ? 'bg-slate-900 text-white' : 'bg-slate-100 text-blue-900'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{mod.subtitle}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => handleDownloadTemplate(moduleSpec)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-blue-900" />
              دانلود فایل نمونه ({moduleSpec.title})
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              مرحله بعد: بارگذاری فایل
            </button>
          </div>
        </section>
      )}

      {/* Step 2: Upload Excel / CSV */}
      {step === 2 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                بارگذاری فایل برای «{moduleSpec.title}»
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                فرمت‌های مجاز: <span className="font-mono">.xlsx, .xls, .csv</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDownloadTemplate(moduleSpec)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-sky-50"
            >
              <Download className="h-3.5 w-3.5" />
              دانلود فایل نمونه
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 text-center transition ${
              dragging
                ? 'border-blue-800 bg-sky-50'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-sky-50/40'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <UploadCloud className="mb-3 h-10 w-10 text-blue-900" />
            <p className="text-sm font-bold text-slate-900">فایل اکسل یا CSV را اینجا رها کنید</p>
            <p className="mt-1 text-xs text-slate-500">یا برای انتخاب از رایانه کلیک نمایید</p>
          </div>

          {parseError && (
            <p className="mt-4 rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
              {parseError}
            </p>
          )}
        </section>
      )}

      {/* Step 3: Mapping & Validation Preview */}
      {step === 3 && (
        <section className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">نگاشت ستون‌ها ({fileName})</h2>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {formatNumberFa(rawRows.length)} ردیف خوانده شد
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="sage" className="tabular-nums">
                  <CheckCircle2 className="h-3 w-3" />
                  {formatNumberFa(validCount)} معتبر
                </Badge>
                {invalidCount > 0 && (
                  <Badge tone="amber" className="tabular-nums">
                    <AlertTriangle className="h-3 w-3" />
                    {formatNumberFa(invalidCount)} نامعتبر
                  </Badge>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {moduleSpec.fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <select
                    value={mapping[field.key] ?? ''}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
                  >
                    <option value="">— انتخاب نشده —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">ردیف</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">وضعیت</th>
                    <th className="px-4 py-3 font-bold">خلاصه داده</th>
                    <th className="px-4 py-3 font-bold">پیام اعتبارسنجی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validatedRows.slice(0, 30).map((row) => (
                    <tr key={row.index} className={row.valid ? '' : 'bg-red-50/40'}>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">
                        {toPersianDigits(row.index + 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {row.valid ? (
                          <Badge tone="sage">معتبر</Badge>
                        ) : (
                          <Badge tone="rose">خطا</Badge>
                        )}
                      </td>
                      <td className="max-w-md truncate px-4 py-2.5 text-slate-700">
                        {Object.values(row.mapped)
                          .filter((v) => String(v).trim() !== '')
                          .slice(0, 4)
                          .join(' • ')}
                      </td>
                      <td className="px-4 py-2.5 text-red-700">{row.error || 'آماده ثبت'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700"
            >
              انتخاب فایل دیگر
            </button>
            <button
              type="button"
              disabled={validCount === 0}
              onClick={handleCommit}
              className="rounded-xl bg-emerald-700 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-40"
            >
              ثبت {formatNumberFa(validCount)} ردیف معتبر در سامانه
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
