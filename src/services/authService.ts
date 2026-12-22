import type { CompanyId, UserRole, UserSession } from '../types';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { dataStore } from './dataStore';

const SESSION_KEY = 'avin_pharma_portal_session_v1';

export const authService = {
  getSession(): UserSession | null {
    return readStorage<UserSession | null>(SESSION_KEY, null);
  },

  loginAsDemoAdmin(): UserSession {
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

  loginWithEmail(email: string): { session: UserSession | null; error?: string } {
    const db = dataStore.getState();
    const normalized = email.trim().toLowerCase();
    const matched = db.employees.find((e) => e.email.toLowerCase() === normalized);
    if (!matched) {
      return {
        session: null,
        error:
          'کاربری با این ایمیل سازمانی یافت نشد. برای ورود سریع از دکمه «ورود به دموی مدیریتی» استفاده کنید.',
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

  switchRoleForDemo(session: UserSession, role: UserRole): UserSession {
    const next: UserSession = { ...session, role };
    writeStorage(SESSION_KEY, next);
    return next;
  },

  setSelectedCompany(session: UserSession, companyId: CompanyId | 'all'): UserSession {
    const next: UserSession = { ...session, selectedCompanyId: companyId };
    writeStorage(SESSION_KEY, next);
    return next;
  },

  logout(): void {
    removeStorage(SESSION_KEY);
  },
};
