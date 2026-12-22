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

export const JALALI_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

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

export function formatJalaliKey(parts: JalaliDateParts): string {
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${parts.year}-${m}-${d}`;
}

export function formatJalaliDisplay(jalaliKey: string): string {
  const normalized = toEnglishDigits(jalaliKey);
  const [y, m, d] = normalized.split('-').map(Number);
  if (!y || !m || !d) return toPersianDigits(jalaliKey);
  const monthName = JALALI_MONTH_NAMES[m - 1] ?? '';
  return `${toPersianDigits(d)} ${monthName} ${toPersianDigits(y)}`;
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
 * Computes Saturday-first weekday index (0 = Saturday ... 6 = Friday)
 * and total days in the given Jalali month using the browser's `Asia/Tehran` Persian calendar.
 */
export function getJalaliMonthMeta(
  year: number,
  month: number,
): { daysInMonth: number; firstWeekdaySatIndex: number } {
  // Approximate Gregorian anchor from Jalali year/month then step to exact day 1
  const approxGregYear = year + 621;
  let cursor = new Date(
    Date.UTC(approxGregYear, month <= 10 ? month + 2 : month - 10, 1, 12, 0, 0),
  );

  for (let i = 0; i < 45; i++) {
    const j = dateToJalali(cursor);
    if (j.year === year && j.month === month && j.day === 1) break;
    const diffDays = (year - j.year) * 365 + (month - j.month) * 30 + (1 - j.day);
    const step = Math.max(
      -20,
      Math.min(
        20,
        diffDays === 0
          ? 1
          : diffDays > 0
            ? Math.max(1, Math.floor(diffDays / 2))
            : Math.min(-1, Math.ceil(diffDays / 2)),
      ),
    );
    cursor = new Date(cursor.getTime() + step * 86_400_000);
  }

  // Fine-tune single day steps if needed
  for (let i = 0; i < 10; i++) {
    const j = dateToJalali(cursor);
    if (j.year === year && j.month === month && j.day === 1) break;
    const forward =
      j.year < year ||
      (j.year === year && j.month < month) ||
      (j.year === year && j.month === month && j.day < 1);
    cursor = new Date(cursor.getTime() + (forward ? 1 : -1) * 86_400_000);
  }

  // Convert JS weekday (0=Sun..6=Sat) -> Saturday=0..Friday=6
  const jsDay = cursor.getUTCDay();
  const firstWeekdaySatIndex = (jsDay + 1) % 7;

  // Count days accurately (handles Esfand leap years!)
  let daysInMonth = month <= 6 ? 31 : month <= 11 ? 30 : 29;
  if (month === 12) {
    const day30 = new Date(cursor.getTime() + 29 * 86_400_000);
    const j30 = dateToJalali(day30);
    if (j30.year === year && j30.month === 12 && j30.day === 30) {
      daysInMonth = 30;
    }
  }

  return { daysInMonth, firstWeekdaySatIndex };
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
