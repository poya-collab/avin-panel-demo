import type {
  AttendanceIntegrationConfig,
  AttendanceRequest,
  AttendanceRequestStatus,
  Department,
  Employee,
  UserRole,
} from '../types';
import {
  formatJalaliDisplay,
  formatJalaliKey,
  getTodayJalali,
  jalaliDaysBetween,
} from '../utils/jalali';
import {
  canConfigureAttendance,
  canReviewAttendance,
  type PermissionOverrides,
} from '../utils/permissions';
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

export function getDirectReportIds(
  actorId: string,
  employees: Employee[],
  departments: Department[],
): Set<string> {
  const headedDeptIds = new Set(
    departments.filter((d) => d.headEmployeeId === actorId).map((d) => d.id),
  );
  return new Set(
    employees
      .filter(
        (e) =>
          e.id !== actorId &&
          (e.managerId === actorId || e.memberships.some((m) => headedDeptIds.has(m.departmentId))),
      )
      .map((e) => e.id),
  );
}

export function isGlobalAttendanceApprover(actor: Employee, activeRole: UserRole): boolean {
  return (
    activeRole === 'admin' || activeRole === 'hr' || /مدیرعامل|مدیر عامل/.test(actor.primaryTitle)
  );
}

/**
 * Shared single source of truth used by both AttendancePage UI and
 * attendanceService.reviewRequest so UI buttons never appear when the service would reject.
 */
export function canApproveRequest(
  actor: Employee,
  activeRole: UserRole,
  request: AttendanceRequest,
  employees: Employee[],
  departments: Department[],
): boolean {
  if (request.employeeId === actor.id) return false;
  if (isGlobalAttendanceApprover(actor, activeRole)) return true;
  const directReports = getDirectReportIds(actor.id, employees, departments);
  if (directReports.has(request.employeeId)) return true;
  return canReviewAttendance(activeRole, actor.permissionOverrides);
}

export const attendanceService = {
  addRequest(input: AttendanceRequestInput, employee: Employee): AttendanceRequest {
    const parsed = attendanceRequestSchema.parse(input);
    if (parsed.endDateJalali < parsed.startDateJalali) {
      throw new Error('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
    }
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
    reviewerId?: string,
    overrides?: PermissionOverrides,
  ): void {
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    const dbSnapshot = dataStore.getState();
    const targetCheck = dbSnapshot.attendanceRequests.find((r) => r.id === id);
    if (!targetCheck) return;
    if (reviewerId && targetCheck.employeeId === reviewerId) {
      throw new Error('تأیید یا رد درخواست مرخصی توسط خود متقاضی مجاز نیست.');
    }

    const reviewerEmployee = reviewerId
      ? dbSnapshot.employees.find((e) => e.id === reviewerId)
      : undefined;
    const allowed = reviewerEmployee
      ? canApproveRequest(
          {
            ...reviewerEmployee,
            permissionOverrides: overrides ?? reviewerEmployee.permissionOverrides,
          },
          activeRole,
          targetCheck,
          dbSnapshot.employees,
          dbSnapshot.departments,
        )
      : canReviewAttendance(activeRole, overrides);
    if (!allowed) {
      throw new Error(
        'فقط مدیر مستقیم، مدیران یا منابع انسانی مجاز به تأیید یا رد این درخواست هستند.',
      );
    }

    // B1: Reject approving daily leave when remaining balance is insufficient instead of clamping to 0
    if (
      targetCheck.type === 'مرخصی روزانه' &&
      targetCheck.status !== 'approved' &&
      nextStatus === 'approved'
    ) {
      const daysNeeded = jalaliDaysBetween(targetCheck.startDateJalali, targetCheck.endDateJalali);
      const targetEmp = dbSnapshot.employees.find((e) => e.id === targetCheck.employeeId);
      if (targetEmp && targetEmp.leaveBalanceDays < daysNeeded) {
        throw new Error(
          `مانده مرخصی همکار (${targetEmp.leaveBalanceDays} روز) برای تأیید این درخواست (${daysNeeded} روز) کافی نیست.`,
        );
      }
    }

    dataStore.update((db) => {
      const target = db.attendanceRequests.find((r) => r.id === id);
      if (!target) return db;
      const daysCount =
        target.type === 'مرخصی روزانه'
          ? jalaliDaysBetween(target.startDateJalali, target.endDateJalali)
          : 0;
      const leaveDelta =
        target.type !== 'مرخصی روزانه'
          ? 0
          : target.status !== 'approved' && nextStatus === 'approved'
            ? -daysCount
            : target.status === 'approved' && nextStatus !== 'approved'
              ? daysCount
              : 0;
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
        employees:
          leaveDelta !== 0
            ? db.employees.map((e) =>
                e.id === target.employeeId
                  ? { ...e, leaveBalanceDays: e.leaveBalanceDays + leaveDelta }
                  : e,
              )
            : db.employees,
      };
    });
  },

  deleteRequest(
    id: string,
    currentUserId: string,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): void {
    const db = dataStore.getState();
    const target = db.attendanceRequests.find((r) => r.id === id);
    if (!target) return;
    const isOwnPending = target.employeeId === currentUserId && target.status === 'pending';
    if (!isOwnPending && !canReviewAttendance(activeRole, overrides)) {
      throw new Error('شما مجوز حذف این درخواست را ندارید.');
    }
    const restoreDays =
      target.status === 'approved' && target.type === 'مرخصی روزانه'
        ? jalaliDaysBetween(target.startDateJalali, target.endDateJalali)
        : 0;
    dataStore.update((current) => ({
      ...current,
      attendanceRequests: current.attendanceRequests.filter((r) => r.id !== id),
      employees:
        restoreDays > 0
          ? current.employees.map((e) =>
              e.id === target.employeeId
                ? { ...e, leaveBalanceDays: e.leaveBalanceDays + restoreDays }
                : e,
            )
          : current.employees,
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
