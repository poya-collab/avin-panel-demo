import { toEnglishDigits, toPersianDigits } from './persian';

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const GREGORIAN_MONTH_NAMES = [
  'ژانویه (Jan)',
  'فوریه (Feb)',
  'مارس (Mar)',
  'آوریل (Apr)',
  'مه (May)',
  'ژوئن (Jun)',
  'ژوئیه (Jul)',
  'اوت (Aug)',
  'سپتامبر (Sep)',
  'اکتبر (Oct)',
  'نوامبر (Nov)',
  'دسامبر (Dec)',
] as const;

export const JALALI_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
export const GREGORIAN_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface JalaliDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const persianFormatter = new Intl.DateTimeFormat('en-US-u-ca-persian', {
  timeZone: 'Asia/Tehran',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

export function dateToJalali(date: Date): JalaliDateParts {
  const parts = persianFormatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1405);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
  return { year, month, day };
}

export function getTodayJalali(): JalaliDateParts {
  return dateToJalali(new Date());
}

export function getTodayGregorian(): JalaliDateParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return {
    year: Number(parts.find((p) => p.type === 'year')?.value ?? 2026),
    month: Number(parts.find((p) => p.type === 'month')?.value ?? 1),
    day: Number(parts.find((p) => p.type === 'day')?.value ?? 1),
  };
}

export function formatJalaliKey(parts: JalaliDateParts): string {
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${parts.year}-${m}-${d}`;
}

export function formatGregorianKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatJalaliDisplay(jalaliKey: string): string {
  const normalized = toEnglishDigits(jalaliKey);
  const [y, m, d] = normalized.split('-').map(Number);
  if (!y || !m || !d) return toPersianDigits(jalaliKey);
  const monthName = JALALI_MONTH_NAMES[m - 1] ?? '';
  return `${toPersianDigits(d)} ${monthName} ${toPersianDigits(y)}`;
}

export function formatGregorianDisplayFromJalaliKey(jalaliKey: string): string {
  const d = jalaliKeyToDate(jalaliKey);
  if (!d) return jalaliKey;
  const monthName = GREGORIAN_MONTH_NAMES[d.getUTCMonth()] ?? '';
  const shortMonth = monthName.match(/\(([^)]+)\)/)?.[1] ?? '';
  return `${d.getUTCDate()} ${shortMonth} ${d.getUTCFullYear()}`;
}

export function formatIsoToJalaliDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return toPersianDigits(isoDate);
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
  if (Number.isNaN(d.getTime())) return toPersianDigits(isoDate);
  return formatJalaliDisplay(formatJalaliKey(dateToJalali(d)));
}

export function parseJalaliKey(jalaliKey: string): JalaliDateParts | null {
  const normalized = toEnglishDigits(jalaliKey).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Parses a Persian display label such as "۲۴ دی ۱۴۰۵" or "12-14 آبان 1405" into a Jalali key.
 */
export function parsePersianDateLabelToJalaliKey(
  label: string,
  fallbackYear = '1405',
): string | null {
  const ascii = toEnglishDigits(label).trim();
  const direct = /(14\d{2})[-/](\d{1,2})[-/](\d{1,2})/.exec(ascii);
  if (direct) {
    return `${direct[1]}-${direct[2].padStart(2, '0')}-${direct[3].padStart(2, '0')}`;
  }
  const monthIdx = JALALI_MONTH_NAMES.findIndex((name) => ascii.includes(name));
  if (monthIdx < 0) return null;
  const yearMatch = /(14\d{2})/.exec(ascii);
  const dayMatch = /(\d{1,2})/.exec(ascii);
  if (!dayMatch) return null;
  const year = yearMatch ? yearMatch[1] : toEnglishDigits(fallbackYear);
  const day = Math.min(31, Math.max(1, Number(dayMatch[1])));
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Converts a Jalali date key (YYYY-MM-DD) into a UTC-noon Date object.
 */
export function jalaliKeyToDate(jalaliKey: string): Date | null {
  const parts = parseJalaliKey(jalaliKey);
  if (!parts) return null;
  const { year, month, day } = parts;
  const approxGregYear = year + 621;
  let cursor = new Date(
    Date.UTC(approxGregYear, month <= 10 ? month + 2 : month - 10, Math.min(28, day), 12, 0, 0),
  );
  for (let i = 0; i < 45; i++) {
    const j = dateToJalali(cursor);
    if (j.year === year && j.month === month && j.day === day) return cursor;
    const diff = (year - j.year) * 365 + (month - j.month) * 30 + (day - j.day);
    const step = Math.max(
      -25,
      Math.min(25, diff === 0 ? 1 : Math.trunc(diff / 2) || Math.sign(diff)),
    );
    cursor = new Date(cursor.getTime() + step * 86_400_000);
  }
  for (let i = 0; i < 15; i++) {
    const j = dateToJalali(cursor);
    if (j.year === year && j.month === month && j.day === day) return cursor;
    const forward =
      j.year < year ||
      (j.year === year && j.month < month) ||
      (j.year === year && j.month === month && j.day < day);
    cursor = new Date(cursor.getTime() + (forward ? 1 : -1) * 86_400_000);
  }
  return cursor;
}

export function isoDateToJalaliKey(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
  if (Number.isNaN(d.getTime())) return null;
  return formatJalaliKey(dateToJalali(d));
}

export function jalaliKeyToIsoDate(jalaliKey: string): string {
  const d = jalaliKeyToDate(jalaliKey);
  if (!d) return '';
  return formatGregorianKey(d);
}

/** Inclusive day count between two Jalali keys (e.g. same day => 1 day). */
export function jalaliDaysBetween(startKey: string, endKey: string): number {
  const a = jalaliKeyToDate(startKey);
  const b = jalaliKeyToDate(endKey);
  if (!a || !b) return 1;
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return Math.max(1, diff + 1);
}

/** Signed days remaining from today (Asia/Tehran) to a Jalali date (`YYYY/MM/DD` or `YYYY-MM-DD`). */
export function daysUntilJalali(dateStr: string): number | null {
  const normalized = toEnglishDigits(dateStr).trim().replace(/\//g, '-');
  const match = /^(14\d{2})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  if (!match) return null;
  const key = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  const target = jalaliKeyToDate(key);
  const today = jalaliKeyToDate(formatJalaliKey(getTodayJalali()));
  if (!target || !today) return null;
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/**
 * Computes Saturday-first weekday index (0 = Saturday ... 6 = Friday)
 * and total days in the given Jalali month using the browser's `Asia/Tehran` Persian calendar.
 */
export function getJalaliMonthMeta(
  year: number,
  month: number,
): { daysInMonth: number; firstWeekdaySatIndex: number } {
  const firstDay = jalaliKeyToDate(formatJalaliKey({ year, month, day: 1 })) ?? new Date();
  const jsDay = firstDay.getUTCDay();
  const firstWeekdaySatIndex = (jsDay + 1) % 7;

  let daysInMonth = month <= 6 ? 31 : month <= 11 ? 30 : 29;
  if (month === 12) {
    const day30 = new Date(firstDay.getTime() + 29 * 86_400_000);
    const j30 = dateToJalali(day30);
    if (j30.year === year && j30.month === 12 && j30.day === 30) {
      daysInMonth = 30;
    }
  }

  return { daysInMonth, firstWeekdaySatIndex };
}

export function getGregorianMonthMeta(
  year: number,
  month: number,
): { daysInMonth: number; firstWeekdayMonIndex: number } {
  const first = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const jsDay = first.getUTCDay(); // 0=Sun..6=Sat
  const firstWeekdayMonIndex = (jsDay + 6) % 7; // 0=Mon..6=Sun
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();
  return { daysInMonth, firstWeekdayMonIndex };
}

export function stepJalaliMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  let m = month + delta;
  let y = year;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return { year: y, month: m };
}

export function stepGregorianMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1, 12, 0, 0));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/** Returns 7 Jalali keys for the week containing `anchorKey` (Sat-start for Jalali, Mon-start for Gregorian). */
export function getWeekKeys(anchorKey: string, mode: 'jalali' | 'gregorian'): string[] {
  const anchor = jalaliKeyToDate(anchorKey) ?? new Date();
  const jsDay = anchor.getUTCDay();
  const offset = mode === 'jalali' ? (jsDay + 1) % 7 : (jsDay + 6) % 7;
  const start = new Date(anchor.getTime() - offset * 86_400_000);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    return formatJalaliKey(dateToJalali(d));
  });
}
