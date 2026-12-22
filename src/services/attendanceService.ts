import type {
  AttendanceIntegrationConfig,
  AttendanceRequest,
  AttendanceRequestStatus,
  Employee,
  UserRole,
} from '../types';
import { formatJalaliDisplay, formatJalaliKey, getTodayJalali } from '../utils/jalali';
import { canConfigureAttendance, canReviewAttendance } from '../utils/permissions';
import { generateId } from '../utils/persian';
import {
  attendanceIntegrationSchema,
  attendanceRequestSchema,
  type AttendanceIntegrationInput,
  type AttendanceRequestInput,
} from '../utils/schemas';
import { dataStore } from './dataStore';

const ATTENDANCE_CONFIG_KEY = 'avin_attendance_integration_v1';

const DEFAULT_CONFIG: AttendanceIntegrationConfig = {
  vendor: 'پگاه‌سیستم',
  webhookUrl: 'https://attendance.avin-pharma.example/api/v1/webhook',
  apiKey: '',
  enabled: false,
};

export const attendanceService = {
  addRequest(input: AttendanceRequestInput, employee: Employee): AttendanceRequest {
    const parsed = attendanceRequestSchema.parse(input);
    const primaryCompanyId =
      employee.memberships.find((m) => m.isPrimary)?.companyId ?? 'avin-darou';
    const created: AttendanceRequest = {
      id: generateId('att'),
      employeeId: employee.id,
      employeeName: employee.fullName,
      companyId: primaryCompanyId,
      type: parsed.type,
      startDateJalali: parsed.startDateJalali,
      endDateJalali: parsed.endDateJalali,
      startTime: parsed.startTime || undefined,
      endTime: parsed.endTime || undefined,
      reason: parsed.reason,
      status: 'pending',
      createdAt: formatJalaliDisplay(formatJalaliKey(getTodayJalali())),
    };
    dataStore.update((db) => ({
      ...db,
      attendanceRequests: [created, ...db.attendanceRequests],
    }));
    return created;
  },

  reviewRequest(
    id: string,
    nextStatus: Exclude<AttendanceRequestStatus, 'pending'>,
    reviewerName: string,
    activeRole: UserRole,
  ): void {
    if (!canReviewAttendance(activeRole)) {
      throw new Error('فقط مدیران و منابع انسانی مجاز به تایید یا رد درخواست‌ها هستند.');
    }
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    dataStore.update((db) => {
      const target = db.attendanceRequests.find((r) => r.id === id);
      if (!target) return db;
      const shouldDeductLeave =
        target.status !== 'approved' && nextStatus === 'approved' && target.type === 'مرخصی روزانه';
      return {
        ...db,
        attendanceRequests: db.attendanceRequests.map((r) =>
          r.id === id
            ? {
                ...r,
                status: nextStatus,
                reviewerName,
                reviewedAt: todayDisplay,
              }
            : r,
        ),
        employees: shouldDeductLeave
          ? db.employees.map((e) =>
              e.id === target.employeeId
                ? { ...e, leaveBalanceDays: Math.max(0, e.leaveBalanceDays - 1) }
                : e,
            )
          : db.employees,
      };
    });
  },

  deleteRequest(id: string, currentUserId: string, activeRole: UserRole): void {
    const db = dataStore.getState();
    const target = db.attendanceRequests.find((r) => r.id === id);
    if (!target) return;
    const isOwnPending = target.employeeId === currentUserId && target.status === 'pending';
    if (!isOwnPending && !canReviewAttendance(activeRole)) {
      throw new Error('شما مجوز حذف این درخواست را ندارید.');
    }
    dataStore.update((current) => ({
      ...current,
      attendanceRequests: current.attendanceRequests.filter((r) => r.id !== id),
    }));
  },

  /**
   * Stored strictly in sessionStorage so integration keys are never persisted
   * in localStorage or source code. Production Phase 2 proxies keys server-side.
   */
  getIntegrationConfig(): AttendanceIntegrationConfig {
    try {
      const raw = window.sessionStorage.getItem(ATTENDANCE_CONFIG_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<AttendanceIntegrationConfig>) };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  },

  saveIntegrationConfig(
    input: AttendanceIntegrationInput,
    activeRole: UserRole,
  ): AttendanceIntegrationConfig {
    if (!canConfigureAttendance(activeRole)) {
      throw new Error('فقط مدیر سیستم مجاز به پیکربندی اتصال دستگاه حضور و غیاب است.');
    }
    const parsed = attendanceIntegrationSchema.parse(input);
    const saved: AttendanceIntegrationConfig = {
      ...parsed,
      lastSyncedAt: new Date().toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Tehran',
      }),
    };
    try {
      window.sessionStorage.setItem(ATTENDANCE_CONFIG_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
    return saved;
  },
};
