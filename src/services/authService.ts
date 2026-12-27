import type { CompanyId, Employee, UserRole, UserSession } from '../types';
import { normalizePhoneDigits, toEnglishDigits } from '../utils/persian';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { dataStore } from './dataStore';

const SESSION_KEY = 'avin_pharma_portal_session_v1';
const DEMO_PW_OVERRIDES_KEY = 'avin_pharma_demo_pw_overrides_v1';

/** Synthetic password for Phase 1 evaluation only; Phase 2 verifies salted Argon2/bcrypt hashes server-side. */
export const DEMO_DEFAULT_PASSWORD = 'avin1234';

function findEmployeeByIdentifier(employees: Employee[], identifier: string): Employee | undefined {
  const normalized = toEnglishDigits(identifier).trim().toLowerCase();
  const handleCandidate = normalized.replace(/^@+/, '');
  const phoneCandidate = normalizePhoneDigits(identifier);
  const isPhoneQuery = /^\+?\d{6,15}$/.test(phoneCandidate);

  return employees.find((e) => {
    if (e.email.toLowerCase() === normalized) return true;
    if (e.handle.toLowerCase() === handleCandidate) return true;
    if (isPhoneQuery) {
      if (e.mobilePhone && normalizePhoneDigits(e.mobilePhone) === phoneCandidate) return true;
      if (e.directPhone && normalizePhoneDigits(e.directPhone) === phoneCandidate) return true;
      if (normalizePhoneDigits(e.phoneExt) === phoneCandidate) return true;
    }
    return false;
  });
}

function readPasswordOverrides(): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(DEMO_PW_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writePasswordOverride(employeeId: string, nextPassword: string): void {
  try {
    const current = readPasswordOverrides();
    window.sessionStorage.setItem(
      DEMO_PW_OVERRIDES_KEY,
      JSON.stringify({ ...current, [employeeId]: nextPassword }),
    );
  } catch {
    // Ignore sessionStorage restrictions
  }
}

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
      actualRole: admin.systemRole,
      loggedInAt: new Date().toISOString(),
      selectedCompanyId: 'all',
    };
    writeStorage(SESSION_KEY, session);
    return session;
  },

  loginWithPassword(
    identifier: string,
    password: string,
  ): { session: UserSession | null; error?: string } {
    const db = dataStore.getState();
    const matched = findEmployeeByIdentifier(db.employees, identifier);
    if (!matched) {
      return {
        session: null,
        error: 'نام کاربری یا رمز عبور نادرست است.',
      };
    }
    const overrides = readPasswordOverrides();
    const expectedPassword = overrides[matched.id] ?? DEMO_DEFAULT_PASSWORD;
    if (password !== expectedPassword) {
      return {
        session: null,
        error: 'نام کاربری یا رمز عبور نادرست است.',
      };
    }
    const session: UserSession = {
      employeeId: matched.id,
      role: matched.systemRole,
      actualRole: matched.systemRole,
      loggedInAt: new Date().toISOString(),
      selectedCompanyId: 'all',
    };
    writeStorage(SESSION_KEY, session);
    return { session };
  },

  /** Used only after verified OTP challenge in LoginPage. */
  loginWithIdentifier(identifier: string): { session: UserSession | null; error?: string } {
    const db = dataStore.getState();
    const matched = findEmployeeByIdentifier(db.employees, identifier);
    if (!matched) {
      return {
        session: null,
        error: 'کاربری با این نام کاربری، ایمیل یا شماره تلفن یافت نشد.',
      };
    }
    const session: UserSession = {
      employeeId: matched.id,
      role: matched.systemRole,
      actualRole: matched.systemRole,
      loggedInAt: new Date().toISOString(),
      selectedCompanyId: 'all',
    };
    writeStorage(SESSION_KEY, session);
    return { session };
  },

  switchRoleView(session: UserSession, role: UserRole): UserSession {
    const db = dataStore.getState();
    const realUser = db.employees.find((e) => e.id === session.employeeId);
    const actualRole = session.actualRole ?? realUser?.systemRole ?? session.role;
    if (actualRole !== 'admin') {
      return session;
    }
    const next: UserSession = { ...session, role, actualRole };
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
    const matched = findEmployeeByIdentifier(db.employees, identifier);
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

  resetPassword(identifier: string, newPassword: string): { ok: boolean; message: string } {
    const db = dataStore.getState();
    const matched = findEmployeeByIdentifier(db.employees, identifier);
    if (!matched) {
      return {
        ok: false,
        message: 'حساب کاربری مورد نظر یافت نشد.',
      };
    }
    if (newPassword.length < 6) {
      return {
        ok: false,
        message: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.',
      };
    }
    writePasswordOverride(matched.id, newPassword);
    return {
      ok: true,
      message: `رمز عبور حساب «${matched.fullName}» با موفقیت تغییر یافت.`,
    };
  },

  logout(): void {
    removeStorage(SESSION_KEY);
    try {
      window.sessionStorage.removeItem('avin_pharma_ai_config_v1');
      window.sessionStorage.removeItem('avin_attendance_integration_v1');
      window.sessionStorage.removeItem(DEMO_PW_OVERRIDES_KEY);
    } catch {
      // Ignore sessionStorage restrictions
    }
  },
};
