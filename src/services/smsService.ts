import { normalizePhoneDigits, toEnglishDigits } from '../utils/persian';

export type SmsProviderId = 'kavenegar' | 'mellipayamak' | 'custom';
export type OtpPurpose = 'login' | 'reset';

export interface SmsGatewayAdapter {
  provider: SmsProviderId;
  sendOtp(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<{ ok: boolean; message: string; expiresInSeconds?: number; demoCodeHint?: string }>;
  verifyOtp(mobile: string, code: string): Promise<{ ok: boolean; message: string }>;
}

/**
 * Frontend-Ready SMS OTP Service Stub (Phase 2 Adapter)
 *
 * Designed as a clean drop-in adapter for Iranian SMS gateways
 * (e.g., Kavenegar, MelliPayamak). NEVER embed real SMS API keys in client code;
 * in Phase 2, route both methods to authenticated backend endpoints that hold
 * provider credentials, enforce rate limiting, and store hashed OTPs with TTL.
 */
const DEMO_OTP_CODE = '123456';
const OTP_TTL_MS = 120_000;

interface PendingOtp {
  code: string;
  purpose: OtpPurpose;
  expiresAt: number;
}

const pendingOtps = new Map<string, PendingOtp>();

function normalizeKey(value: string): string {
  const digits = normalizePhoneDigits(value);
  if (/^\+?989\d{9}$/.test(digits)) return `0${digits.slice(-10)}`;
  if (/^09\d{9}$/.test(digits)) return digits;
  return toEnglishDigits(value).trim().toLowerCase();
}

export function isValidIranianMobile(value: string): boolean {
  const normalized = normalizeKey(value);
  return /^09\d{9}$/.test(normalized);
}

export const smsService: SmsGatewayAdapter = {
  provider: 'kavenegar',

  async sendOtp(mobile: string, purpose: OtpPurpose) {
    const key = normalizeKey(mobile);
    if (purpose === 'login' && !/^09\d{9}$/.test(key)) {
      return {
        ok: false,
        message: 'شماره تلفن همراه باید ۱۱ رقم و با پیش‌شماره 09 باشد (مثلاً 09123456789).',
      };
    }
    if (!key) {
      return {
        ok: false,
        message: 'شماره موبایل یا شناسه کاربری معتبر وارد کنید.',
      };
    }

    pendingOtps.set(key, {
      code: DEMO_OTP_CODE,
      purpose,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    return {
      ok: true,
      expiresInSeconds: OTP_TTL_MS / 1000,
      demoCodeHint: DEMO_OTP_CODE,
      message:
        purpose === 'login'
          ? 'کد تأیید یک‌بارمصرف پیامک شد.'
          : 'کد تأیید ۶ رقمی بازیابی رمز عبور ارسال شد.',
    };
  },

  async verifyOtp(mobile: string, code: string) {
    const key = normalizeKey(mobile);
    const cleanCode = toEnglishDigits(code).trim();

    if (!/^\d{6}$/.test(cleanCode)) {
      return {
        ok: false,
        message: 'کد تأیید باید دقیقاً ۶ رقم باشد.',
      };
    }

    const record = pendingOtps.get(key);
    if (!record) {
      return {
        ok: false,
        message: 'ابتدا درخواست ارسال کد تأیید را ثبت کنید.',
      };
    }
    if (Date.now() > record.expiresAt) {
      pendingOtps.delete(key);
      return {
        ok: false,
        message: 'اعتبار کد تأیید به پایان رسیده است؛ مجدداً ارسال کنید.',
      };
    }
    if (record.code !== cleanCode) {
      return {
        ok: false,
        message: 'کد تأیید واردشده نادرست است.',
      };
    }

    pendingOtps.delete(key);
    return {
      ok: true,
      message: 'کد تأیید با موفقیت احراز شد.',
    };
  },
};
