import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Pill,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  UserCheck,
  Users,
} from 'lucide-react';
import type { EducationLevel, Employee, PortalDatabase, UserRole } from '../types';
import { academyService } from '../services/academyService';
import { orgService } from '../services/orgService';
import { portfolioService } from '../services/portfolioService';
import { generateUniqueHandle } from '../utils/handleGenerator';
import { getTodayJalali, jalaliKeyToIsoDate } from '../utils/jalali';
import {
  canAccessDataImport,
  canAccessResumeBank,
  canManageOrgStructure,
  type PermissionOverrides,
} from '../utils/permissions';
import {
  formatNumberFa,
  normalizePhoneDigits,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/persian';
import { buildEmployeeMatchKey, normalizePersianName } from '../utils/textNormalize';
import {
  candidateImportSchema,
  departmentSchema,
  drugRecordSchema,
  employeeSchema,
} from '../utils/schemas';
import { readStorage, writeStorage } from '../utils/storage';
import { InfoTooltip, Tooltip } from '../components/common/Tooltip';
import { Badge } from '../components/ui/Badge';

interface ImportCenterPageProps {
  db: PortalDatabase;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  actorName: string;
  onNotify: (msg: string) => void;
}

type ImportTarget = 'employees' | 'drugs' | 'candidates' | 'departments' | 'dynamic';

interface FieldSpec {
  key: string;
  label: string;
  required: boolean;
  aliases: string[];
}

interface ModuleImportConfig {
  id: ImportTarget;
  title: string;
  subtitle: string;
  icon: typeof Users;
  companyScoped: boolean;
  matchKeyFields: string[];
  ignoredHeaders: string[];
  defaultValues: Record<string, string | number>;
  fields: FieldSpec[];
  sampleRow: Record<string, string | number>;
}

interface DynamicImportDataset {
  fileName: string;
  importedAt: string;
  headers: string[];
  rows: Array<Record<string, string>>;
}

const DYNAMIC_STORAGE_KEY = 'avin_pharma_dynamic_imports_v1';
const BASE_IGNORED_HEADERS = ['ردیف', 'شماره ردیف', 'row'];

const HEADER_KEYWORDS = [
  'نام و نام خانوادگی',
  'نام خانوادگی',
  'شماره پرسنلی',
  'کد پرسنلی',
  'جایگاه سازمانی',
  'واحد سازمانی',
  'نام کاربری',
  'مدرک تحصیلی',
  'تاریخ استخدام',
  'تاریخ تولد',
  'تاریخ شروع',
  'تلفن همراه',
  'کد پروانه',
  'دسته درمانی',
  'موقعیت شغلی',
  'ردیف',
  'نام',
  'پرسنلی',
  'واحد',
  'دپارتمان',
  'شرکت',
  'سمت',
  'جایگاه',
  'تلفن',
  'موبایل',
  'همراه',
  'تاریخ',
  'تولد',
  'استخدام',
  'مدرک',
  'تحصیلات',
  'ایمیل',
  'داخلی',
  'کد',
  'پروانه',
  'name',
  'fullname',
  'email',
  'phone',
  'mobile',
  'department',
  'company',
  'title',
  'code',
];

const MODULE_IMPORT_CONFIG: Record<ImportTarget, ModuleImportConfig> = {
  employees: {
    id: 'employees',
    title: 'منابع انسانی و پرسنل',
    subtitle: 'ورود هوشمند فهرست پرسنل (فقط نام و نام خانوادگی الزامی است)',
    icon: Users,
    companyScoped: true,
    matchKeyFields: ['personnelCode', 'fullName', 'email'],
    ignoredHeaders: BASE_IGNORED_HEADERS,
    defaultValues: { primaryTitle: 'همکار', departmentName: 'عمومی و ستادی' },
    fields: [
      {
        key: 'fullName',
        label: 'نام و نام خانوادگی',
        required: true,
        aliases: [
          'نام و نام خانوادگی کارمند',
          'نام و نام خانوادگی',
          'نام کارمند',
          'fullname',
          'full_name',
          'name',
          'نام',
        ],
      },
      {
        key: 'primaryTitle',
        label: 'جایگاه سازمانی / سمت',
        required: false,
        aliases: [
          'جایگاه سازمانی',
          'عنوان شغلی',
          'پوزیشن',
          'جایگاه',
          'سمت',
          'title',
          'role',
          'position',
        ],
      },
      {
        key: 'departmentId',
        label: 'واحد سازمانی / دپارتمان',
        required: false,
        aliases: ['واحد سازمانی', 'نام واحد', 'دپارتمان', 'واحد', 'departmentid', 'department'],
      },
      {
        key: 'companyId',
        label: 'شرکت تابعه',
        required: false,
        aliases: ['شرکت تابعه', 'نام شرکت', 'شناسه شرکت', 'شرکت', 'companyid', 'company'],
      },
      {
        key: 'mobilePhone',
        label: 'تلفن همراه',
        required: false,
        aliases: ['تلفن همراه', 'شماره همراه', 'شماره موبایل', 'موبایل', 'همراه', 'mobile', 'cell'],
      },
      {
        key: 'phoneExt',
        label: 'داخلی / تلفن ثابت',
        required: false,
        aliases: ['شماره داخلی', 'تلفن ثابت', 'داخلی', 'تلفن', 'ext', 'phone'],
      },
      {
        key: 'email',
        label: 'ایمیل سازمانی',
        required: false,
        aliases: ['ایمیل سازمانی', 'پست الکترونیک', 'ایمیل', 'email', 'mail'],
      },
      {
        key: 'handle',
        label: 'نام کاربری (خودکار اگر خالی باشد)',
        required: false,
        aliases: ['نام کاربری', 'یوزرنیم', 'handle', 'username'],
      },
      {
        key: 'personnelCode',
        label: 'شماره پرسنلی',
        required: false,
        aliases: ['شماره پرسنلی', 'کد پرسنلی', 'پرسنلی', 'personnelcode', 'employee_code'],
      },
      {
        key: 'birthDate',
        label: 'تاریخ تولد',
        required: false,
        aliases: ['تاریخ تولد', 'تولد', 'birthdate', 'dob'],
      },
      {
        key: 'joinDate',
        label: 'تاریخ استخدام / شروع',
        required: false,
        aliases: ['تاریخ استخدام', 'تاریخ شروع همکاری', 'تاریخ شروع', 'شروع همکاری', 'joindate'],
      },
      {
        key: 'educationLevel',
        label: 'مدرک تحصیلی',
        required: false,
        aliases: ['مدرک تحصیلی', 'مقطع تحصیلی', 'تحصیلات', 'مدرک', 'education'],
      },
      {
        key: 'age',
        label: 'سن (اختیاری)',
        required: false,
        aliases: ['سن', 'age'],
      },
    ],
    sampleRow: {
      'شماره پرسنلی': '1084',
      'نام و نام خانوادگی کارمند': 'رضا تهرانی',
      شرکت: 'اوین دارو',
      'واحد سازمانی': 'فروش و بازرگانی',
      'جایگاه سازمانی': 'کارشناس فروش بیمارستانی',
      'تلفن همراه': '09120001234',
      'تاریخ تولد': '1373/04/15',
      'تاریخ استخدام': '1402/06/01',
      'مدرک تحصیلی': 'کارشناسی',
    },
  },
  drugs: {
    id: 'drugs',
    title: 'سبد دارویی و مجوزها',
    subtitle: 'ورود هوشمند داروهای تولیدی و وارداتی (فقط نام دارو الزامی است)',
    icon: Pill,
    companyScoped: true,
    matchKeyFields: ['licenseCode', 'nameFa'],
    ignoredHeaders: BASE_IGNORED_HEADERS,
    defaultValues: {
      therapeuticCategory: 'عمومی و تخصصی',
      drugType: 'تولیدی',
      dosageForm: 'نامشخص',
      status: 'فعال',
      expiryJalali: '1408/01/01',
    },
    fields: [
      {
        key: 'nameFa',
        label: 'نام فارسی دارو',
        required: true,
        aliases: ['نام فارسی دارو', 'نام دارو', 'namefa', 'name'],
      },
      {
        key: 'genericName',
        label: 'نام ژنریک',
        required: false,
        aliases: ['نام ژنریک', 'generic'],
      },
      {
        key: 'therapeuticCategory',
        label: 'دسته درمانی',
        required: false,
        aliases: ['دسته درمانی', 'category'],
      },
      {
        key: 'drugType',
        label: 'نوع (تولیدی/وارداتی)',
        required: false,
        aliases: ['نوع', 'type'],
      },
      {
        key: 'companyId',
        label: 'شرکت مالک',
        required: false,
        aliases: ['شرکت مالک', 'شرکت', 'companyid', 'company'],
      },
      {
        key: 'licenseCode',
        label: 'کد پروانه',
        required: false,
        aliases: ['کد پروانه', 'شماره پروانه', 'license', 'code'],
      },
      {
        key: 'dosageForm',
        label: 'شکل دارویی',
        required: false,
        aliases: ['شکل دارویی', 'dosage', 'form'],
      },
      {
        key: 'status',
        label: 'وضعیت (فعال/در حال تمدید)',
        required: false,
        aliases: ['وضعیت', 'status'],
      },
      {
        key: 'expiryJalali',
        label: 'تاریخ انقضا (1408/06/15)',
        required: false,
        aliases: ['تاریخ انقضا', 'انقضا', 'expiry'],
      },
    ],
    sampleRow: {
      nameFa: 'اوین‌ویتال ۵۰',
      genericName: 'AvinVital 50mg',
      therapeuticCategory: 'عمومی و تخصصی',
      drugType: 'تولیدی',
      companyId: 'اوین دارو',
      licenseCode: 'AVN-IRC-9910',
      dosageForm: 'قرص روکش‌دار',
      status: 'فعال',
      expiryJalali: '1408/06/15',
    },
  },
  candidates: {
    id: 'candidates',
    title: 'رزومه‌بانک',
    subtitle: 'افزودن هوشمند متقاضیان با حفظ ستون‌های اضافی (فقط نام متقاضی الزامی است)',
    icon: UserCheck,
    companyScoped: true,
    matchKeyFields: ['email', 'fullName'],
    ignoredHeaders: BASE_IGNORED_HEADERS,
    defaultValues: {
      targetRole: 'عمومی',
      departmentName: 'منابع انسانی',
      email: 'pending@avin-pharma.example',
      phone: '0000000',
      experienceYears: 0,
      education: 'نامشخص',
    },
    fields: [
      {
        key: 'fullName',
        label: 'نام متقاضی',
        required: true,
        aliases: ['نام و نام خانوادگی', 'نام متقاضی', 'fullname', 'name', 'نام'],
      },
      {
        key: 'targetRole',
        label: 'موقعیت شغلی',
        required: false,
        aliases: ['موقعیت شغلی', 'جایگاه سازمانی', 'سمت', 'role', 'position'],
      },
      {
        key: 'departmentName',
        label: 'واحد مربوطه',
        required: false,
        aliases: ['واحد سازمانی', 'دپارتمان', 'واحد', 'department'],
      },
      {
        key: 'companyId',
        label: 'شرکت',
        required: false,
        aliases: ['شرکت', 'companyid', 'company'],
      },
      { key: 'email', label: 'ایمیل', required: false, aliases: ['ایمیل', 'email', 'mail'] },
      {
        key: 'phone',
        label: 'شماره تماس',
        required: false,
        aliases: ['تلفن همراه', 'موبایل', 'تلفن', 'phone', 'mobile'],
      },
      {
        key: 'experienceYears',
        label: 'سابقه (سال)',
        required: false,
        aliases: ['سابقه کار', 'سابقه', 'experience', 'exp'],
      },
      {
        key: 'education',
        label: 'مدرک تحصیلی',
        required: false,
        aliases: ['مدرک تحصیلی', 'تحصیلات', 'education'],
      },
    ],
    sampleRow: {
      fullName: 'شیدا موسوی',
      targetRole: 'کارشناس رگولاتوری',
      departmentName: 'رگولاتوری',
      companyId: 'دنیادارو سپهر',
      email: 'sh.mousavi@applicant.example',
      phone: '09120004412',
      experienceYears: 3,
      education: 'دکترای داروسازی',
    },
  },
  departments: {
    id: 'departments',
    title: 'دپارتمان‌ها',
    subtitle: 'ایجاد هوشمند واحدها در شرکت‌های تابعه (فقط نام دپارتمان الزامی است)',
    icon: Building2,
    companyScoped: true,
    matchKeyFields: ['companyId', 'name'],
    ignoredHeaders: BASE_IGNORED_HEADERS,
    defaultValues: { colorTone: 'blue' },
    fields: [
      {
        key: 'companyId',
        label: 'شرکت',
        required: false,
        aliases: ['شرکت', 'companyid', 'company'],
      },
      {
        key: 'name',
        label: 'نام دپارتمان',
        required: true,
        aliases: ['نام واحد', 'نام دپارتمان', 'واحد سازمانی', 'دپارتمان', 'name'],
      },
      { key: 'code', label: 'کد واحد', required: false, aliases: ['کد واحد', 'کد', 'code'] },
      {
        key: 'description',
        label: 'شرح مأموریت',
        required: false,
        aliases: ['شرح مأموریت', 'توضیحات', 'توضیح', 'description', 'desc'],
      },
    ],
    sampleRow: {
      companyId: 'اوین دارو',
      name: 'واحد تحقیق و توسعه (R&D)',
      code: 'AD-RND',
      description: 'پژوهش و فرمولاسیون داروهای نوین تخصصی',
    },
  },
  dynamic: {
    id: 'dynamic',
    title: 'فروش / سایر بخش‌ها (ورود پویا)',
    subtitle: 'پذیرش هر فایل Excel/CSV بدون محدودیت ستون با ذخیره پویا و خروجی اکسل',
    icon: Database,
    companyScoped: false,
    matchKeyFields: [],
    ignoredHeaders: [],
    defaultValues: {},
    fields: [],
    sampleRow: {
      نام_مشتری: 'پخش نمونه',
      منطقه: 'تهران',
      فروش_ماهانه: 1200,
      توضیحات: 'نمونه ورود پویا',
    },
  },
};

const TARGET_MODULES: ModuleImportConfig[] = Object.values(MODULE_IMPORT_CONFIG);

function normalizeText(value: string): string {
  return toEnglishDigits(value)
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Scans the first 10 rows of a 2D sheet array and detects the real header row,
 * skipping single-cell title/banner rows (e.g., row 0 in real HR Excel exports).
 */
function detectHeaderRowIndex(aoa: unknown[][], moduleConfig?: ModuleImportConfig): number {
  const limit = Math.min(10, aoa.length);
  const dynamicKeywords = moduleConfig
    ? [...HEADER_KEYWORDS, ...moduleConfig.fields.flatMap((f) => [f.label, ...f.aliases])]
    : HEADER_KEYWORDS;
  const normalizedKeywords = Array.from(new Set(dynamicKeywords.map(normalizeText))).filter(
    (k) => k.length >= 2,
  );
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const row = Array.isArray(aoa[i]) ? aoa[i] : [];
    const nonEmptyCells = row
      .map((cell) => normalizeText(String(cell ?? '')))
      .filter((txt) => txt.length > 0);

    if (nonEmptyCells.length === 0) continue;
    // Strongly penalize single-cell title/banner rows
    let score = nonEmptyCells.length === 1 ? -10 : nonEmptyCells.length * 2;
    const textCells = nonEmptyCells.filter((txt) => !/^\d+([./-]\d+)*$/.test(txt));
    score += textCells.length * 2;

    for (const cell of nonEmptyCells) {
      if (normalizedKeywords.some((kw) => cell.includes(kw))) {
        score += 6;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Builds clean unique column headers + row objects from a 2D sheet array starting at `headerRowIdx`.
 */
function extractTableFromAoa(
  aoa: unknown[][],
  headerRowIdx: number,
): { headers: string[]; rows: Array<Record<string, string>> } {
  const rawHeaderRow = Array.isArray(aoa[headerRowIdx]) ? aoa[headerRowIdx] : [];
  const dataRows = aoa.slice(headerRowIdx + 1);

  const used = new Map<string, number>();
  const colSpecs: Array<{ colIdx: number; header: string }> = [];

  rawHeaderRow.forEach((cell, colIdx) => {
    const trimmed = String(cell ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const hasDataInCol = dataRows.some((r) => String(r?.[colIdx] ?? '').trim() !== '');
    if (!trimmed && !hasDataInCol) return;

    const base = trimmed || `ستون ${colIdx + 1}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    const header = count === 1 ? base : `${base} (${count})`;
    colSpecs.push({ colIdx, header });
  });

  const headers = colSpecs.map((c) => c.header);
  const rows: Array<Record<string, string>> = [];

  for (const r of dataRows) {
    if (!Array.isArray(r)) continue;
    const obj: Record<string, string> = {};
    let hasAnyValue = false;
    for (const { colIdx, header } of colSpecs) {
      const val = String(r[colIdx] ?? '').trim();
      obj[header] = val;
      if (val !== '') hasAnyValue = true;
    }
    if (hasAnyValue) {
      rows.push(obj);
    }
  }

  return { headers, rows };
}

/**
 * Smart auto-mapping: exact match first, then longest matching alias so specific
 * Persian HR headers (e.g., "نام و نام خانوادگی کارمند") bind accurately without collisions.
 */
function buildAutoMapping(headers: string[], fields: FieldSpec[]): Record<string, string> {
  const autoMap: Record<string, string> = {};
  const claimedHeaders = new Set<string>();

  for (const field of fields) {
    const candidates = [field.key, field.label, ...field.aliases].map(normalizeText);
    // Exact match pass
    const exact = headers.find(
      (h) => !claimedHeaders.has(h) && candidates.includes(normalizeText(h)),
    );
    if (exact) {
      autoMap[field.key] = exact;
      claimedHeaders.add(exact);
      continue;
    }
    // Longest partial alias pass
    let bestHeader = '';
    let bestAliasLen = 0;
    for (const h of headers) {
      if (claimedHeaders.has(h)) continue;
      const normH = normalizeText(h);
      for (const alias of candidates) {
        if (alias.length >= 3 && normH.includes(alias) && alias.length > bestAliasLen) {
          bestAliasLen = alias.length;
          bestHeader = h;
        }
      }
    }
    if (bestHeader) {
      autoMap[field.key] = bestHeader;
      claimedHeaders.add(bestHeader);
    }
  }

  return autoMap;
}

function normalizeEducationLevel(raw: string): EducationLevel | undefined {
  const norm = normalizeText(raw);
  if (!norm) return undefined;
  if (norm.includes('دکتر') || norm.includes('phd') || norm.includes('تخصصی')) {
    return 'دکتری/تخصصی';
  }
  if (norm.includes('ارشد') || norm.includes('فوق لیسانس') || norm.includes('master')) {
    return 'کارشناسی ارشد';
  }
  if (norm.includes('کارشناسی') || norm.includes('لیسانس') || norm.includes('bachelor')) {
    return 'کارشناسی';
  }
  if (norm.includes('دیپلم') || norm.includes('فوق دیپلم') || norm.includes('کاردانی')) {
    return 'دیپلم';
  }
  return undefined;
}

function parseJalaliDateParts(raw: string): { year: number; month: number; day: number } | null {
  const ascii = toEnglishDigits(raw).trim();
  const match = /(1[34]\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})/.exec(ascii);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function normalizeMobileSafe(raw: string): string {
  const digits = normalizePhoneDigits(raw);
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  if (/^09\d{9}$/.test(digits)) return digits;
  return '';
}

function buildRowPreviewLabel(index: number, aoa: unknown[][]): string {
  const row = Array.isArray(aoa[index]) ? aoa[index] : [];
  const sample = row
    .map((c) => String(c ?? '').trim())
    .filter(Boolean)
    .slice(0, 4)
    .join(' | ');
  const clipped = sample.length > 56 ? `${sample.slice(0, 56)}...` : sample;
  return `ردیف ${toPersianDigits(index + 1)}${clipped ? ` — ${clipped}` : ' (خالی)'}`;
}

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
  const [sheetAoa, setSheetAoa] = useState<unknown[][]>([]);
  const [headerRowIndex, setHeaderRowIndex] = useState(0);
  const [detectedRowIndex, setDetectedRowIndex] = useState(0);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, string>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parseError, setParseError] = useState('');
  const [commitReport, setCommitReport] = useState<{
    inserted: number;
    mergedCount: number;
    createdDepartmentsCount: number;
    failures: Array<{ rowNumber: number; summary: string; reason: string }>;
    extraColumnsCount: number;
  } | null>(null);
  const [dynamicDatasets, setDynamicDatasets] = useState<DynamicImportDataset[]>(() =>
    readStorage<DynamicImportDataset[]>(DYNAMIC_STORAGE_KEY, []),
  );
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const moduleSpec = MODULE_IMPORT_CONFIG[target];

  const applyHeaderRow = (aoa: unknown[][], rowIdx: number, spec = moduleSpec) => {
    const safeIdx = Math.max(0, Math.min(aoa.length - 1, rowIdx));
    const extracted = extractTableFromAoa(aoa, safeIdx);
    const autoMap = spec.fields.length > 0 ? buildAutoMapping(extracted.headers, spec.fields) : {};
    setHeaderRowIndex(safeIdx);
    setHeaders(extracted.headers);
    setRawRows(extracted.rows);
    setMapping(autoMap);
  };

  const handleSelectTarget = (nextTarget: ImportTarget) => {
    setTarget(nextTarget);
    if (sheetAoa.length > 0) {
      const nextSpec = TARGET_MODULES.find((m) => m.id === nextTarget) ?? TARGET_MODULES[0];
      const extracted = extractTableFromAoa(sheetAoa, headerRowIndex);
      setHeaders(extracted.headers);
      setRawRows(extracted.rows);
      setMapping(
        nextSpec.fields.length > 0 ? buildAutoMapping(extracted.headers, nextSpec.fields) : {},
      );
    }
  };

  const handleDownloadTemplate = async (spec = moduleSpec) => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet([spec.sampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `avin-template-${spec.id}.xlsx`);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setParseError('');
    try {
      const [buffer, XLSX] = await Promise.all([file.arrayBuffer(), import('xlsx')]);
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) throw new Error('فایل اکسل فاقد شیت معتبر است.');
      const sheet = workbook.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        raw: false,
      });
      if (aoa.length === 0) throw new Error('هیچ ردیف داده‌ای در فایل یافت نشد.');

      const bestHeaderIdx = detectHeaderRowIndex(aoa, moduleSpec);
      const extracted = extractTableFromAoa(aoa, bestHeaderIdx);
      if (extracted.headers.length === 0) {
        throw new Error('سرستون معتبری در فایل یافت نشد.');
      }

      setFileName(file.name);
      setSheetAoa(aoa);
      setDetectedRowIndex(bestHeaderIdx);
      setHeaderRowIndex(bestHeaderIdx);
      setHeaders(extracted.headers);
      setRawRows(extracted.rows);
      setMapping(
        moduleSpec.fields.length > 0 ? buildAutoMapping(extracted.headers, moduleSpec.fields) : {},
      );
      setCommitReport(null);
      setStep(3);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'خطا در خواندن فایل اکسل / CSV');
    }
  };

  // Unmapped non-empty columns automatically preserved as dynamic `customFields` (excluding module ignored headers)
  const ignoredSet = useMemo(
    () => new Set(moduleSpec.ignoredHeaders.map(normalizeText)),
    [moduleSpec.ignoredHeaders],
  );

  const unmappedExtraHeaders = useMemo(() => {
    if (target === 'dynamic') return headers;
    const mappedHeaderSet = new Set(Object.values(mapping).filter(Boolean));
    return headers.filter((h) => !mappedHeaderSet.has(h) && !ignoredSet.has(normalizeText(h)));
  }, [headers, mapping, target, ignoredSet]);

  const validatedRows = useMemo(() => {
    const isExecutiveDeptName = (normName: string) =>
      normName.includes('دفتر مدیریت عامل') ||
      normName.includes('مدیریت عامل') ||
      normName.includes('مدیرعامل');

    const resolveCompanyId = (raw: unknown, fallbackId: string): string => {
      const val = String(raw ?? '').trim();
      if (!val) return fallbackId;
      const norm = normalizeText(val);
      const matched = db.companies.find(
        (c) =>
          normalizeText(c.id) === norm ||
          normalizeText(c.code) === norm ||
          normalizeText(c.nameFa) === norm ||
          normalizeText(c.shortName) === norm ||
          normalizeText(c.nameEn) === norm ||
          normalizeText(c.nameFa).includes(norm) ||
          norm.includes(normalizeText(c.shortName)),
      );
      return matched?.id ?? fallbackId;
    };

    const resolveEmployeeDepartmentTarget = (
      rawDept: string,
      companyId: string,
      primaryTitle: string,
    ): { departmentId: string; createDeptName: string | null } => {
      const cleanDept = rawDept.replace(/\s+/g, ' ').trim();
      const normTitle = normalizeText(primaryTitle);
      const isCeo = normTitle.includes('مدیرعامل') || normTitle.includes('مدیر عامل');
      const companyDepts = db.departments.filter((d) => d.companyId === companyId);

      // Keep CEO strictly isolated in the executive office department OF THAT TARGET COMPANY (no cross-company ID leak)
      if (isCeo) {
        const execDept = companyDepts.find((d) => isExecutiveDeptName(normalizeText(d.name)));
        if (execDept) {
          return { departmentId: execDept.id, createDeptName: null };
        }
        return { departmentId: '__AUTO_DEPT__', createDeptName: 'دفتر مدیریت عامل' };
      }

      // Never dump non-CEO employees into executive office when department is blank
      const effectiveName = cleanDept || 'عمومی و ستادی';
      const norm = normalizeText(effectiveName);

      // Only match non-executive departments (unless user explicitly typed executive office)
      const explicitExec = isExecutiveDeptName(norm);
      const matchInCompany = companyDepts.find((d) => {
        const dNorm = normalizeText(d.name);
        if (!explicitExec && isExecutiveDeptName(dNorm)) return false;
        return (
          normalizeText(d.id) === norm ||
          normalizeText(d.code) === norm ||
          dNorm === norm ||
          dNorm.includes(norm) ||
          (dNorm.length >= 3 && norm.includes(dNorm))
        );
      });
      if (matchInCompany) {
        return { departmentId: matchInCompany.id, createDeptName: null };
      }

      return { departmentId: '__AUTO_DEPT__', createDeptName: effectiveName };
    };

    const batchTakenHandles = db.employees.map((e) => e.handle);
    const currentJalaliYear = getTodayJalali().year;

    // Pre-build fuzzy lookup maps for existing employees (honorific-stripped key, personnel code, email)
    const existingByMatchKey = new Map<string, Employee>();
    const existingByCode = new Map<string, Employee>();
    const existingByEmail = new Map<string, Employee>();
    for (const emp of db.employees) {
      const key = buildEmployeeMatchKey(emp.fullName);
      if (key && !existingByMatchKey.has(key)) existingByMatchKey.set(key, emp);
      const pCode = toEnglishDigits(
        emp.customFields?.['شماره پرسنلی'] ?? emp.customFields?.['کد پرسنلی'] ?? '',
      ).trim();
      if (pCode && !existingByCode.has(pCode)) existingByCode.set(pCode, emp);
      const eMail = (emp.email ?? '').trim().toLowerCase();
      if (eMail && !existingByEmail.has(eMail)) existingByEmail.set(eMail, emp);
    }

    return rawRows.map((row, index) => {
      const mapped: Record<string, string> = {};
      moduleSpec.fields.forEach((f) => {
        const col = mapping[f.key];
        mapped[f.key] = col ? String(row[col] ?? '').trim() : '';
      });

      const customFields: Record<string, string> = {};
      unmappedExtraHeaders.forEach((h) => {
        if (target !== 'dynamic' && ignoredSet.has(normalizeText(h))) return;
        const v = String(row[h] ?? '').trim();
        if (v !== '') customFields[h] = v;
      });

      if (target === 'dynamic') {
        const nonEmptyCount = Object.values(customFields).length;
        return {
          index,
          mapped: customFields,
          customFields,
          valid: nonEmptyCount > 0,
          data: nonEmptyCount > 0 ? customFields : null,
          error: nonEmptyCount > 0 ? '' : 'ردیف فاقد داده است',
        };
      }

      const defaultCompanyId = db.companies[0]?.id ?? 'avin-darou';
      const resolvedCompanyId = resolveCompanyId(mapped.companyId, defaultCompanyId);

      if (target === 'employees') {
        const fullName = normalizePersianName(mapped.fullName ?? '');
        const matchKey = buildEmployeeMatchKey(fullName);
        const personnelCodeAscii = toEnglishDigits(mapped.personnelCode ?? '').trim();
        const incomingEmailLower = (mapped.email ?? '').trim().toLowerCase();
        const existingMatch =
          (personnelCodeAscii ? existingByCode.get(personnelCodeAscii) : undefined) ??
          (matchKey ? existingByMatchKey.get(matchKey) : undefined) ??
          (incomingEmailLower ? existingByEmail.get(incomingEmailLower) : undefined);

        const companyId = resolvedCompanyId;
        const primaryTitle = mapped.primaryTitle || existingMatch?.primaryTitle || 'همکار';
        const deptResolution = resolveEmployeeDepartmentTarget(
          mapped.departmentId ?? '',
          companyId,
          primaryTitle,
        );
        const departmentId = deptResolution.departmentId;

        // Preserve extra HR fields safely without rejecting rows
        if (mapped.personnelCode) customFields['شماره پرسنلی'] = mapped.personnelCode;
        if (mapped.birthDate) customFields['تاریخ تولد'] = mapped.birthDate;
        if (mapped.educationLevel) customFields['مدرک تحصیلی'] = mapped.educationLevel;
        if (mapped.joinDate) customFields['تاریخ استخدام'] = mapped.joinDate;
        if (
          mapped.companyId &&
          companyId === defaultCompanyId &&
          !normalizeText(db.companies[0]?.nameFa ?? '').includes(normalizeText(mapped.companyId))
        ) {
          customFields['شرکت (خام)'] = mapped.companyId;
        }
        if (mapped.departmentId) customFields['واحد سازمانی (خام)'] = mapped.departmentId;

        const rawMobile = mapped.mobilePhone ?? '';
        const validMobile = normalizeMobileSafe(rawMobile);
        if (rawMobile && !validMobile) {
          customFields['تلفن همراه (خام)'] = rawMobile;
        }

        const birthParts = mapped.birthDate ? parseJalaliDateParts(mapped.birthDate) : null;
        const birthMonthDay = birthParts
          ? `${String(birthParts.month).padStart(2, '0')}-${String(birthParts.day).padStart(2, '0')}`
          : undefined;
        const derivedAge = birthParts
          ? Math.max(18, Math.min(80, currentJalaliYear - birthParts.year))
          : undefined;

        const joinParts = mapped.joinDate ? parseJalaliDateParts(mapped.joinDate) : null;
        const joinIso =
          (joinParts &&
            jalaliKeyToIsoDate(
              `${joinParts.year}-${String(joinParts.month).padStart(2, '0')}-${String(joinParts.day).padStart(2, '0')}`,
            )) ||
          existingMatch?.joinDate ||
          new Date().toISOString().slice(0, 10);

        const rawAge = toEnglishDigits(mapped.age ?? '').trim();
        const ageValue =
          rawAge && !Number.isNaN(Number(rawAge))
            ? Number(rawAge)
            : (derivedAge ?? existingMatch?.age ?? 30);

        const rawEmail = mapped.email ?? '';
        const emailValue = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : '';
        if (rawEmail && !emailValue) {
          customFields['ایمیل (خام)'] = rawEmail;
        }

        const rawHandle = (mapped.handle ?? '').replace(/^@+/, '').trim();
        const safeHandle = existingMatch
          ? existingMatch.handle
          : /^[a-zA-Z0-9._-]{3,32}$/.test(rawHandle)
            ? rawHandle.toLowerCase()
            : generateUniqueHandle(fullName || `user${index + 1}`, batchTakenHandles);
        if (!existingMatch) {
          batchTakenHandles.push(safeHandle);
        }

        const educationLevel = normalizeEducationLevel(mapped.educationLevel ?? '');

        const res = employeeSchema.safeParse({
          fullName,
          handle: safeHandle,
          email: emailValue,
          phoneExt: toEnglishDigits(mapped.phoneExt ?? '')
            .trim()
            .slice(0, 16),
          mobilePhone: validMobile || undefined,
          systemRole: existingMatch?.systemRole ?? 'employee',
          primaryTitle,
          bio: existingMatch?.bio ?? 'عضو ثبت‌شده در ساختار گروه دارویی اوین',
          officialJobDescription:
            existingMatch?.officialJobDescription ?? `انجام وظایف تخصصی در سمت ${primaryTitle}`,
          joinDate: joinIso,
          birthMonthDay,
          educationLevel,
          age: Math.max(18, Math.min(80, Math.round(ageValue))),
          avatarColor: existingMatch?.avatarColor ?? 'bg-slate-800 text-white',
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
          memberships: [
            {
              companyId,
              departmentId,
              roleTitle: primaryTitle,
              isPrimary: true,
              activityNote: 'ورود اطلاعات اکسل',
            },
          ],
        });
        return {
          index,
          mapped: { ...mapped, fullName },
          customFields,
          valid: res.success,
          data: res.success ? res.data : null,
          autoCreateDeptName: existingMatch ? null : deptResolution.createDeptName,
          targetCompanyId: companyId,
          mergeTargetId: existingMatch?.id ?? null,
          mergeTargetName: existingMatch?.fullName ?? null,
          matchKey,
          personnelCodeAscii,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      if (target === 'drugs') {
        const nameFa = (mapped.nameFa ?? '').trim();
        const defaults = MODULE_IMPORT_CONFIG.drugs.defaultValues;
        const validCategories = [
          'انکولوژی',
          'قلبی و عروقی',
          'اعصاب و روان',
          'ایمونولوژی',
          'عمومی و تخصصی',
        ];
        const categoryVal = validCategories.includes(mapped.therapeuticCategory)
          ? mapped.therapeuticCategory
          : String(defaults.therapeuticCategory);
        if (mapped.therapeuticCategory && !validCategories.includes(mapped.therapeuticCategory)) {
          customFields['دسته درمانی (خام)'] = mapped.therapeuticCategory;
        }
        const typeVal =
          mapped.drugType === 'وارداتی' || mapped.drugType === 'تولیدی'
            ? mapped.drugType
            : String(defaults.drugType);
        const statusVal =
          mapped.status === 'در حال تمدید' || mapped.status === 'فعال'
            ? mapped.status
            : String(defaults.status);
        const expiryParts = mapped.expiryJalali ? parseJalaliDateParts(mapped.expiryJalali) : null;
        const expiryVal = expiryParts
          ? `${expiryParts.year}/${String(expiryParts.month).padStart(2, '0')}/${String(expiryParts.day).padStart(2, '0')}`
          : String(defaults.expiryJalali);
        if (mapped.expiryJalali && !expiryParts) {
          customFields['تاریخ انقضا (خام)'] = mapped.expiryJalali;
        }
        const compPrefix = (
          db.companies.find((c) => c.id === resolvedCompanyId)?.code || 'AVN'
        ).toUpperCase();
        const res = drugRecordSchema.safeParse({
          nameFa,
          genericName: mapped.genericName || nameFa,
          therapeuticCategory: categoryVal,
          drugType: typeVal,
          companyId: resolvedCompanyId,
          licenseCode:
            mapped.licenseCode || `${compPrefix}-IRC-${String(index + 1).padStart(4, '0')}`,
          dosageForm: mapped.dosageForm || String(defaults.dosageForm),
          status: statusVal,
          expiryJalali: expiryVal,
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
        });
        return {
          index,
          mapped,
          customFields,
          valid: res.success,
          data: res.success ? res.data : null,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      if (target === 'departments') {
        const deptName = (mapped.name ?? '').trim();
        const compPrefix = (
          db.companies.find((c) => c.id === resolvedCompanyId)?.code || 'DEP'
        ).toUpperCase();
        const res = departmentSchema.safeParse({
          companyId: resolvedCompanyId,
          name: deptName,
          code: mapped.code || `${compPrefix}-D${String(index + 1).padStart(2, '0')}`,
          description: mapped.description || `واحد ${deptName}`,
          parentDepartmentId: null,
          headEmployeeId: null,
          colorTone: 'blue',
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
        });
        return {
          index,
          mapped,
          customFields,
          valid: res.success,
          data: res.success ? res.data : null,
          error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
        };
      }

      const candDefaults = MODULE_IMPORT_CONFIG.candidates.defaultValues;
      const rawCandEmail = (mapped.email ?? '').trim();
      const candEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawCandEmail)
        ? rawCandEmail
        : String(candDefaults.email);
      if (rawCandEmail && candEmail !== rawCandEmail) {
        customFields['ایمیل (خام)'] = rawCandEmail;
      }
      const res = candidateImportSchema.safeParse({
        fullName: normalizePersianName(mapped.fullName ?? ''),
        targetRole: mapped.targetRole || String(candDefaults.targetRole),
        departmentName: mapped.departmentName || String(candDefaults.departmentName),
        companyId: resolvedCompanyId,
        email: candEmail,
        phone: mapped.phone
          ? normalizePhoneDigits(mapped.phone) || mapped.phone
          : String(candDefaults.phone),
        experienceYears: mapped.experienceYears || candDefaults.experienceYears,
        education: mapped.education || String(candDefaults.education),
        status: 'interviewing',
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      });
      return {
        index,
        mapped,
        customFields,
        valid: res.success,
        data: res.success ? res.data : null,
        error: res.success ? '' : (res.error.issues[0]?.message ?? 'خطای اعتبارسنجی'),
      };
    });
  }, [
    rawRows,
    moduleSpec.fields,
    mapping,
    target,
    db.companies,
    db.departments,
    db.employees,
    ignoredSet,
    unmappedExtraHeaders,
  ]);

  const validCount = validatedRows.filter((r) => r.valid).length;
  const mergePreviewCount = validatedRows.filter(
    (r) => r.valid && 'mergeTargetId' in r && Boolean(r.mergeTargetId),
  ).length;
  const invalidCount = validatedRows.length - validCount;

  const handleCommit = () => {
    if (target === 'dynamic') {
      const validDynamic = validatedRows
        .filter((r) => r.valid && r.data)
        .map((r) => r.data as Record<string, string>);
      const nextDataset: DynamicImportDataset = {
        fileName: fileName || 'dynamic-import.xlsx',
        importedAt: new Date().toLocaleDateString('fa-IR'),
        headers,
        rows: validDynamic,
      };
      const updated = [nextDataset, ...dynamicDatasets].slice(0, 10);
      setDynamicDatasets(updated);
      writeStorage(DYNAMIC_STORAGE_KEY, updated);
      setCommitReport({
        inserted: validDynamic.length,
        mergedCount: 0,
        createdDepartmentsCount: 0,
        failures: [],
        extraColumnsCount: headers.length,
      });
      onNotify(
        `${formatNumberFa(validDynamic.length)} ردیف با ${formatNumberFa(headers.length)} ستون پویا ذخیره شد.`,
      );
      setRawRows([]);
      setSheetAoa([]);
      setHeaders([]);
      setFileName('');
      setStep(1);
      return;
    }

    let inserted = 0;
    let mergedCount = 0;
    let createdDepartmentsCount = 0;
    const autoDeptCache = new Map<string, string>();
    const batchEmpByKey = new Map<string, string>();
    const batchEmpByCode = new Map<string, string>();
    const batchEmpByEmail = new Map<string, string>();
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
          const empPayload = row.data as Parameters<typeof orgService.addEmployee>[0];
          const matchKey = 'matchKey' in row ? (row.matchKey as string) : '';
          const pCode = 'personnelCodeAscii' in row ? (row.personnelCodeAscii as string) : '';
          const emailLower = (empPayload.email ?? '').trim().toLowerCase();
          const preMatchedId = 'mergeTargetId' in row ? (row.mergeTargetId as string | null) : null;
          const mergeId =
            preMatchedId ??
            (pCode ? batchEmpByCode.get(pCode) : undefined) ??
            (matchKey ? batchEmpByKey.get(matchKey) : undefined) ??
            (emailLower ? batchEmpByEmail.get(emailLower) : undefined) ??
            null;

          if (mergeId) {
            if (!canManageOrgStructure(activeRole, permissionOverrides)) {
              throw new Error(
                'فقط کاربران دارای مجوز مدیریت ساختار (org:manage) مجاز به ورود/ویرایش پرسنل هستند.',
              );
            }
            orgService.mergeEmployeeData(
              mergeId,
              {
                fullName: empPayload.fullName,
                email: empPayload.email,
                mobilePhone: empPayload.mobilePhone,
                phoneExt: empPayload.phoneExt,
                birthMonthDay: empPayload.birthMonthDay,
                educationLevel: empPayload.educationLevel,
                customFields: empPayload.customFields,
              },
              { actorRole: activeRole, actorOverrides: permissionOverrides, source: 'import' },
            );
            if (matchKey) batchEmpByKey.set(matchKey, mergeId);
            if (pCode) batchEmpByCode.set(pCode, mergeId);
            if (emailLower) batchEmpByEmail.set(emailLower, mergeId);
            mergedCount += 1;
            return;
          }

          if (!canManageOrgStructure(activeRole, permissionOverrides)) {
            throw new Error(
              'فقط کاربران دارای مجوز مدیریت ساختار (org:manage) مجاز به ورود پرسنل جدید هستند.',
            );
          }

          const autoDeptName =
            'autoCreateDeptName' in row ? (row.autoCreateDeptName as string | null) : null;
          if (autoDeptName && empPayload.memberships[0]) {
            const compId = empPayload.memberships[0].companyId;
            const cacheKey = `${compId}:${normalizeText(autoDeptName)}`;
            let realDeptId = autoDeptCache.get(cacheKey);
            if (!realDeptId) {
              const comp = db.companies.find((c) => c.id === compId);
              const prefix = (comp?.code || 'DEP').toUpperCase().slice(0, 4);
              const isExec =
                normalizeText(autoDeptName).includes('مدیریت عامل') ||
                normalizeText(autoDeptName).includes('مدیرعامل');
              const createdDept = orgService.addDepartment({
                companyId: compId,
                name: autoDeptName,
                code: `${prefix}-U${String(createdDepartmentsCount + 1).padStart(2, '0')}`,
                description: `واحد ${autoDeptName} (ایجادشده خودکار از فایل اکسل پرسنلی)`,
                parentDepartmentId: null,
                headEmployeeId: null,
                colorTone: isExec ? 'navy' : 'blue',
              });
              realDeptId = createdDept.id;
              autoDeptCache.set(cacheKey, realDeptId);
              createdDepartmentsCount += 1;
            }
            empPayload.memberships = empPayload.memberships.map((m, idx) =>
              idx === 0 ? { ...m, departmentId: realDeptId } : m,
            );
          }
          const created = orgService.addEmployee(empPayload, activeRole);
          if (matchKey) batchEmpByKey.set(matchKey, created.id);
          if (pCode) batchEmpByCode.set(pCode, created.id);
          if (emailLower) batchEmpByEmail.set(emailLower, created.id);
        } else if (target === 'drugs') {
          portfolioService.addDrug(
            row.data as Parameters<typeof portfolioService.addDrug>[0],
            activeRole,
            permissionOverrides,
          );
        } else if (target === 'departments') {
          const deptPayload = row.data as Parameters<typeof orgService.addDepartment>[0];
          const existsInCompany = db.departments.some(
            (d) =>
              d.companyId === deptPayload.companyId &&
              normalizeText(d.name) === normalizeText(deptPayload.name),
          );
          if (existsInCompany) {
            mergedCount += 1;
            return;
          }
          orgService.addDepartment(deptPayload);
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
    setCommitReport({
      inserted,
      mergedCount,
      createdDepartmentsCount,
      failures,
      extraColumnsCount: unmappedExtraHeaders.length,
    });
    onNotify(
      `${formatNumberFa(inserted)} ردیف جدید ثبت شد${mergedCount > 0 ? `، ${formatNumberFa(mergedCount)} رکورد با همکاران موجود ادغام شد` : ''}${createdDepartmentsCount > 0 ? `، ${formatNumberFa(createdDepartmentsCount)} واحد جدید ایجاد گردید` : ''} (${formatNumberFa(failures.length)} رد شده).`,
    );
    setRawRows([]);
    setSheetAoa([]);
    setHeaders([]);
    setFileName('');
    setStep(1);
  };

  const handleExportDynamic = async (ds: DynamicImportDataset) => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(ds.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, `avin-dynamic-${ds.fileName.replace(/\.[^.]+$/, '')}.xlsx`);
    onNotify('فایل اکسل داده‌های پویا دریافت شد.');
  };

  const handleExport = async (kind: 'employees' | 'drugs' | 'candidates') => {
    const XLSX = await import('xlsx');
    if (kind === 'employees') {
      const customKeys = Array.from(
        new Set(db.employees.flatMap((e) => Object.keys(e.customFields ?? {}))),
      );
      const rows = db.employees.map((e) => {
        const base: Record<string, string | number | undefined> = {
          نام: e.fullName,
          نام_کاربری: `@${e.handle}`,
          ایمیل: e.email,
          سمت: e.primaryTitle,
          تلفن_همراه: e.mobilePhone ?? '',
          داخلی: e.phoneExt,
          سن: e.age,
          تحصیلات: e.educationLevel,
          جنسیت: e.gender ?? '',
          تأهل: e.maritalStatus ?? '',
          مانده_مرخصی: e.leaveBalanceDays,
          شرکت‌ها: e.memberships.map((m) => m.companyId).join(', '),
        };
        customKeys.forEach((k) => {
          base[k] = e.customFields?.[k] ?? '';
        });
        return base;
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Employees');
      XLSX.writeFile(wb, 'avin-employees-export.xlsx');
      onNotify('فایل اکسل فهرست پرسنل (همراه با ستون‌های سفارشی) دریافت شد.');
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
              دریافت فوری داده‌های به‌روز سامانه همراه با ستون‌های سفارشی واردشده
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
              <Badge tone="sage">{formatNumberFa(commitReport.inserted)} ردیف جدید ثبت شد</Badge>
              {commitReport.mergedCount > 0 && (
                <Badge tone="blue">
                  {formatNumberFa(commitReport.mergedCount)} رکورد ادغام و تکمیل شد
                </Badge>
              )}
              {commitReport.createdDepartmentsCount > 0 && (
                <Badge tone="ice">
                  {formatNumberFa(commitReport.createdDepartmentsCount)} واحد جدید ایجاد شد
                </Badge>
              )}
              {commitReport.extraColumnsCount > 0 && (
                <Badge tone="slate">
                  {formatNumberFa(commitReport.extraColumnsCount)} ستون جدید حفظ شد
                </Badge>
              )}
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
          { num: 3, title: 'نگاشت هوشمند و تأیید' },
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

      {/* Step 1: Explicit Destination Module Selection */}
      {step === 1 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                مرحله ۱: ماژول / بخش مقصد را مشخص کنید
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                پیش از بارگذاری فایل، مقصد ورود رکوردها را انتخاب کنید. ستون‌های اضافی فایل به‌صورت
                خودکار حفظ می‌شوند.
              </p>
            </div>
            <Badge tone="ice">مقصد انتخاب‌شده: {moduleSpec.title}</Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_MODULES.map((mod) => {
              const Icon = mod.icon;
              const selected = target === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleSelectTarget(mod.id)}
                  className={`relative flex items-start justify-between gap-3 rounded-2xl border p-4 text-right transition ${
                    selected
                      ? 'border-blue-900 bg-sky-50/80 shadow-xs ring-2 ring-blue-900/15'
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                        {selected && <Badge tone="navy">فعال</Badge>}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{mod.subtitle}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {dynamicDatasets.length > 0 && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="mb-2 text-xs font-bold text-slate-800">
                فایل‌های پویای ثبت‌شده ({formatNumberFa(dynamicDatasets.length)})
              </h3>
              <div className="flex flex-wrap gap-2">
                {dynamicDatasets.slice(0, 4).map((ds, i) => (
                  <button
                    key={`${ds.fileName}-${i}`}
                    type="button"
                    onClick={() => handleExportDynamic(ds)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-700" />
                    <span>{ds.fileName}</span>
                    <span className="text-slate-400">({formatNumberFa(ds.rows.length)} ردیف)</span>
                  </button>
                ))}
              </div>
            </div>
          )}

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
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900"
            >
              ادامه و بارگذاری فایل برای «{moduleSpec.title}»
            </button>
          </div>
        </section>
      )}

      {/* Step 2: Upload Excel / CSV */}
      {step === 2 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-900 ring-1 ring-sky-200">
                مقصد فعال: {moduleSpec.title}
              </div>
              <h2 className="text-sm font-bold text-slate-900">
                بارگذاری فایل Excel یا CSV با تشخیص هوشمند ردیف سرستون
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                فرمت‌های مجاز: <span className="font-mono">.xlsx, .xls, .csv</span> — ردیف عنوان یا
                بنر ابتدای فایل به‌صورت خودکار رد می‌شود.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                تغییر ماژول مقصد
              </button>
              <button
                type="button"
                onClick={() => handleDownloadTemplate(moduleSpec)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-sky-50"
              >
                <Download className="h-3.5 w-3.5" />
                دانلود فایل نمونه
              </button>
            </div>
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

      {/* Step 3: Smart Header Row Override, Mapping & Dynamic Extra Columns */}
      {step === 3 && (
        <section className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    نگاشت هوشمند ستون‌ها — {fileName}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    مقصد: <strong className="text-blue-900">{moduleSpec.title}</strong> •{' '}
                    {formatNumberFa(rawRows.length)} ردیف داده • {formatNumberFa(headers.length)}{' '}
                    ستون شناسایی‌شده
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="sage">
                  <CheckCircle2 className="h-3 w-3" />
                  {formatNumberFa(validCount)} معتبر
                </Badge>
                {invalidCount > 0 && (
                  <Badge tone="amber">
                    <AlertTriangle className="h-3 w-3" />
                    {formatNumberFa(invalidCount)} نامعتبر
                  </Badge>
                )}
              </div>
            </div>

            {/* Smart Header Row Detection & Manual Override */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-sky-50/60 px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-blue-950">
                <Sparkles className="h-4 w-4 shrink-0 text-blue-900" />
                <span>
                  ردیف سرستون تشخیص داده‌شده:{' '}
                  <strong>ردیف {toPersianDigits(detectedRowIndex + 1)}</strong>
                  {detectedRowIndex > 0 && (
                    <span className="mr-1.5 text-[11px] text-emerald-800">
                      (ردیف‌های عنوان/بنر قبلی به‌صورت خودکار رد شدند)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="header-row-override"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-bold text-slate-700"
                >
                  <span>ردیف سرستون:</span>
                  <InfoTooltip
                    text="اگر تشخیص خودکار ردیف عنوان‌ها درست نبود، ردیف واقعی سرستون‌ها را اینجا انتخاب کنید"
                    align="end"
                  />
                </label>
                <select
                  id="header-row-override"
                  value={headerRowIndex}
                  onChange={(e) => applyHeaderRow(sheetAoa, Number(e.target.value))}
                  className="h-8 max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
                >
                  {sheetAoa.slice(0, Math.min(10, sheetAoa.length)).map((_, idx) => (
                    <option key={idx} value={idx}>
                      {buildRowPreviewLabel(idx, sheetAoa)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Standard Field Mapping */}
            {moduleSpec.fields.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {moduleSpec.fields.map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      {field.label}{' '}
                      {field.required ? (
                        <span className="text-red-500">*</span>
                      ) : (
                        <span className="text-[10px] font-normal text-slate-400">(اختیاری)</span>
                      )}
                    </label>
                    <select
                      value={mapping[field.key] ?? ''}
                      onChange={(e) =>
                        setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs"
                    >
                      <option value="">— نادیده گرفتن / خودکار —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {/* Dynamic Extra Columns (auto-preserved under customFields) */}
            {unmappedExtraHeaders.length > 0 && (
              <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-950">
                    ستون‌های جدید شناسایی‌شده ({formatNumberFa(unmappedExtraHeaders.length)})
                  </span>
                  <span className="text-[11px] text-emerald-800">
                    این ستون‌ها حذف نمی‌شوند و در فیلدهای پویا (customFields) هر رکورد ذخیره
                    می‌شوند.
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {unmappedExtraHeaders.map((h) => (
                    <span
                      key={h}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800"
                    >
                      <span>{h}</span>
                      <Tooltip text="این ستون در فیلدهای استاندارد نیست و به‌صورت خودکار در «سایر اطلاعات همکار» ذخیره می‌شود">
                        <span className="cursor-help rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                          ستون جدید (افزودن خودکار)
                        </span>
                      </Tooltip>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">ردیف</th>
                    <th className="whitespace-nowrap px-4 py-3 font-bold">وضعیت</th>
                    <th className="px-4 py-3 font-bold">خلاصه داده</th>
                    <th className="px-4 py-3 font-bold">ستون‌های اضافی</th>
                    <th className="px-4 py-3 font-bold">پیام اعتبارسنجی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validatedRows.slice(0, 30).map((row) => (
                    <tr key={row.index} className={row.valid ? '' : 'bg-red-50/40'}>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {toPersianDigits(row.index + 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {!row.valid ? (
                          <Badge tone="rose">خطا</Badge>
                        ) : 'mergeTargetId' in row && row.mergeTargetId ? (
                          <Tooltip text="این ردیف با همکار موجود تطبیق خورد و فقط اطلاعات جدید آن بدون ساخت رکورد تکراری اضافه می‌شود">
                            <Badge tone="blue" className="cursor-help">
                              ادغام با موجود
                            </Badge>
                          </Tooltip>
                        ) : (
                          <Badge tone="sage">ثبت جدید</Badge>
                        )}
                      </td>
                      <td className="max-w-sm truncate px-4 py-2.5 text-slate-700">
                        {Object.values(row.mapped)
                          .filter((v) => String(v).trim() !== '')
                          .slice(0, 4)
                          .join(' • ')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                        {Object.keys(row.customFields).length > 0
                          ? `${formatNumberFa(Object.keys(row.customFields).length)} فیلد پویا`
                          : '—'}
                      </td>
                      <td
                        className={`px-4 py-2.5 ${row.valid ? 'text-slate-600' : 'text-red-700'}`}
                      >
                        {!row.valid
                          ? row.error
                          : 'mergeTargetName' in row && row.mergeTargetName
                            ? `ادغام اطلاعات با «${row.mergeTargetName}»`
                            : 'آماده ثبت'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {validatedRows.length > 30 && (
              <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center text-[11px] text-slate-500">
                نمایش ۳۰ ردیف نخست از {formatNumberFa(validatedRows.length)} ردیف شناسایی‌شده (همه
                ردیف‌های معتبر ثبت خواهند شد).
              </div>
            )}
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
              {mergePreviewCount > 0
                ? `ثبت ${formatNumberFa(validCount - mergePreviewCount)} جدید و ادغام ${formatNumberFa(mergePreviewCount)} رکورد در «${moduleSpec.title}»`
                : `ثبت ${formatNumberFa(validCount)} ردیف معتبر در «${moduleSpec.title}»`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
