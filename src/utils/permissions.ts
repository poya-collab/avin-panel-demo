import type { PermissionKey, UserRole } from '../types';

/**
 * RBAC Permission Matrix (Dynamic Per-User Overrides)
 *
 * Client-side checks control UI flows and module visibility.
 * Production deployments enforce every permission server-side against
 * verified session tokens (HttpOnly cookies / signed JWT) with audit logging.
 */

export type Permission = PermissionKey;
export type PermissionOverrides = Partial<Record<PermissionKey, boolean>>;

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    'org:manage',
    'company:create',
    'role:assign_admin',
    'events:manage',
    'portfolio:manage',
    'calendar:manage_holding',
    'calendar:manage_department',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'hr:analytics',
    'resume_bank:view',
    'resume_bank:edit',
    'attendance:review',
    'attendance:configure',
    'data:import',
    'ai:configure',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
  ],
  manager: [
    'events:manage',
    'portfolio:manage',
    'calendar:manage_department',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'hr:analytics',
    'resume_bank:view',
    'resume_bank:edit',
    'attendance:review',
    'data:import',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
  ],
  hr: [
    'org:manage',
    'calendar:manage_holding',
    'calendar:manage_department',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'hr:analytics',
    'resume_bank:view',
    'resume_bank:edit',
    'attendance:review',
    'data:import',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
  ],
  employee: ['profile:edit_own', 'ai_hub:access', 'chat:access'],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'مدیر سیستم',
  manager: 'مدیر ارشد',
  hr: 'منابع انسانی',
  employee: 'همکار',
};

export const OVERRIDEABLE_PERMISSIONS: Array<{
  key: PermissionKey;
  label: string;
  description: string;
}> = [
  {
    key: 'resume_bank:view',
    label: 'رزومه‌بانک',
    description: 'مشاهده پرونده متقاضیان و ارزیابی‌ها',
  },
  {
    key: 'hr:analytics',
    label: 'تحلیل منابع انسانی',
    description: 'دسترسی به کشو و نمودارهای آماری پرسنل',
  },
  {
    key: 'attendance:review',
    label: 'کارتابل تأیید مرخصی',
    description: 'تأیید یا رد درخواست‌های مرخصی و تردد',
  },
  {
    key: 'portfolio:manage',
    label: 'مدیریت سبد دارویی',
    description: 'افزودن، ویرایش و حذف محصولات دارویی',
  },
  {
    key: 'data:import',
    label: 'ورود و خروجی اطلاعات',
    description: 'واردسازی و دانلود فایل‌های اکسل',
  },
  {
    key: 'ai:configure',
    label: 'تنظیمات هوش مصنوعی',
    description: 'مدیریت API و پایگاه دانش دستیارها',
  },
  {
    key: 'org:manage',
    label: 'مدیریت شرکت‌ها و واحدها',
    description: 'مدیریت چارت، واحدها و اعضا',
  },
];

export function hasPermission(
  role: UserRole,
  permission: Permission,
  overrides?: PermissionOverrides,
): boolean {
  if (overrides && typeof overrides[permission] === 'boolean') {
    return overrides[permission] as boolean;
  }
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessResumeBank(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'resume_bank:view', overrides);
}

export function canViewRestrictedCourses(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'course:restricted_view', overrides);
}

export function canViewHrAnalytics(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'hr:analytics', overrides);
}

export function canManageOrgStructure(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'org:manage', overrides);
}

export function canCreateCompany(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'company:create', overrides);
}

export function canAccessDataImport(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'data:import', overrides);
}

export function canConfigureAiHub(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'ai:configure', overrides);
}

export function canAssignRole(
  actorRole: UserRole,
  targetRole: UserRole,
  overrides?: PermissionOverrides,
): boolean {
  if (!canManageOrgStructure(actorRole, overrides)) return false;
  if (targetRole === 'admin') {
    return hasPermission(actorRole, 'role:assign_admin', overrides);
  }
  return true;
}

export function canManageContent(role: UserRole, overrides?: PermissionOverrides): boolean {
  return (
    hasPermission(role, 'events:manage', overrides) ||
    hasPermission(role, 'academy:manage', overrides)
  );
}

export function canManagePortfolio(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'portfolio:manage', overrides);
}

export function canReviewAttendance(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'attendance:review', overrides);
}

export function canConfigureAttendance(role: UserRole, overrides?: PermissionOverrides): boolean {
  return hasPermission(role, 'attendance:configure', overrides);
}

export function getAllowedCalendarScopes(
  role: UserRole,
  overrides?: PermissionOverrides,
): Array<'personal' | 'department' | 'company' | 'holding'> {
  if (hasPermission(role, 'calendar:manage_holding', overrides)) {
    return ['holding', 'company', 'department', 'personal'];
  }
  if (hasPermission(role, 'calendar:manage_department', overrides)) {
    return ['department', 'personal'];
  }
  return ['personal'];
}

export function canEditCalendarEvent(
  role: UserRole,
  currentUserId: string,
  eventScope: 'holding' | 'company' | 'department' | 'personal',
  createdByUserId: string,
  overrides?: PermissionOverrides,
): boolean {
  if (eventScope === 'personal') return createdByUserId === currentUserId;
  if (role === 'admin') return true;
  if (eventScope === 'holding' || eventScope === 'company') {
    return hasPermission(role, 'calendar:manage_holding', overrides);
  }
  return hasPermission(role, 'calendar:manage_department', overrides);
}
