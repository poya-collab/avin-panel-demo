import type { CompanyId, UserRole, UserSession } from '../types';
import { normalizePhoneDigits, toEnglishDigits } from '../utils/persian';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { dataStore } from './dataStore';

const SESSION_KEY = 'avin_pharma_portal_session_v1';

export const authService = {
  getSession(): UserSession | null {
    return readStorage<UserSession | null>(SESSION_KEY, null);
  },

  loginAsExecutive(): UserSession {
    const db = dataStore.getState();
    const admin = db.employees.find((e) => e.systemRole === 'admin') ?? db.employees[0];
    const session: UserSession = {
      employeeId: admin.id,
      role: admin.systemRole,
      loggedInAt: new Date().toISOString(),
      selectedCompanyId: 'all',
    };
    writeStorage(SESSION_KEY, session);
    return session;
  },

  loginWithIdentifier(identifier: string): { session: UserSession | null; error?: string } {
    const db = dataStore.getState();
    const normalized = toEnglishDigits(identifier).trim().toLowerCase();
    const handleCandidate = normalized.replace(/^@+/, '');
    const phoneCandidate = normalizePhoneDigits(identifier);
    const isPhoneQuery = /^\+?\d{6,15}$/.test(phoneCandidate);

    const matched = db.employees.find((e) => {
      if (e.email.toLowerCase() === normalized) return true;
      if (e.handle.toLowerCase() === handleCandidate) return true;
      if (isPhoneQuery) {
        if (e.mobilePhone && normalizePhoneDigits(e.mobilePhone) === phoneCandidate) return true;
        if (e.directPhone && normalizePhoneDigits(e.directPhone) === phoneCandidate) return true;
        if (normalizePhoneDigits(e.phoneExt) === phoneCandidate) return true;
      }
      return false;
    });
    if (!matched) {
      return {
        session: null,
        error: 'کاربری با این نام کاربری، ایمیل یا شماره تلفن یافت نشد.',
      };
    }
    const session: UserSession = {
      employeeId: matched.id,
      role: matched.systemRole,
      loggedInAt: new Date().toISOString(),
      selectedCompanyId: 'all',
    };
    writeStorage(SESSION_KEY, session);
    return { session };
  },

  switchRoleView(session: UserSession, role: UserRole): UserSession {
    const next: UserSession = { ...session, role };
    writeStorage(SESSION_KEY, next);
    return next;
  },

  setSelectedCompany(session: UserSession, companyId: CompanyId | 'all'): UserSession {
    const next: UserSession = { ...session, selectedCompanyId: companyId };
    writeStorage(SESSION_KEY, next);
    return next;
  },

  requestPasswordReset(identifier: string): { ok: boolean; message: string } {
    const db = dataStore.getState();
    const normalized = toEnglishDigits(identifier).trim().toLowerCase();
    const handleCandidate = normalized.replace(/^@+/, '');
    const phoneCandidate = normalizePhoneDigits(identifier);
    const isPhoneQuery = /^\+?\d{6,15}$/.test(phoneCandidate);

    const matched = db.employees.find((e) => {
      if (e.email.toLowerCase() === normalized) return true;
      if (e.handle.toLowerCase() === handleCandidate) return true;
      if (isPhoneQuery) {
        if (e.mobilePhone && normalizePhoneDigits(e.mobilePhone) === phoneCandidate) return true;
        if (e.directPhone && normalizePhoneDigits(e.directPhone) === phoneCandidate) return true;
      }
      return false;
    });
    if (!matched) {
      return {
        ok: false,
        message: 'حسابی با این نام کاربری، ایمیل یا شماره تلفن یافت نشد.',
      };
    }
    return {
      ok: true,
      message: `درخواست بازیابی رمز عبور برای «${matched.fullName}» ثبت شد.`,
    };
  },

  logout(): void {
    removeStorage(SESSION_KEY);
  },
};
