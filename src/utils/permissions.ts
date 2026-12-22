import type { UserRole } from '../types';

/**
 * RBAC Permission Matrix
 *
 * Client-side checks control UI flows and module visibility.
 * Production deployments enforce every permission server-side against
 * verified session tokens (HttpOnly cookies / signed JWT) with audit logging.
 */

export type Permission =
  | 'org:manage'
  | 'company:create'
  | 'role:assign_admin'
  | 'events:manage'
  | 'portfolio:manage'
  | 'calendar:manage_holding'
  | 'calendar:manage_department'
  | 'academy:manage'
  | 'sop:manage'
  | 'course:restricted_view'
  | 'resume_bank:view'
  | 'resume_bank:edit'
  | 'attendance:review'
  | 'attendance:configure'
  | 'data:import'
  | 'ai:configure'
  | 'profile:edit_own'
  | 'ai_hub:access'
  | 'chat:access';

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

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessResumeBank(role: UserRole): boolean {
  return hasPermission(role, 'resume_bank:view');
}

export function canViewRestrictedCourses(role: UserRole): boolean {
  return hasPermission(role, 'course:restricted_view');
}

export function canManageOrgStructure(role: UserRole): boolean {
  return hasPermission(role, 'org:manage');
}

export function canCreateCompany(role: UserRole): boolean {
  return hasPermission(role, 'company:create');
}

export function canAccessDataImport(role: UserRole): boolean {
  return hasPermission(role, 'data:import');
}

export function canConfigureAiHub(role: UserRole): boolean {
  return hasPermission(role, 'ai:configure');
}

export function canReviewAttendance(role: UserRole): boolean {
  return hasPermission(role, 'attendance:review');
}

export function canConfigureAttendance(role: UserRole): boolean {
  return hasPermission(role, 'attendance:configure');
}

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (!canManageOrgStructure(actorRole)) return false;
  if (targetRole === 'admin') {
    return hasPermission(actorRole, 'role:assign_admin');
  }
  return true;
}

export function canManageContent(role: UserRole): boolean {
  return hasPermission(role, 'events:manage') || hasPermission(role, 'academy:manage');
}

export function canManagePortfolio(role: UserRole): boolean {
  return hasPermission(role, 'portfolio:manage');
}

export function getAllowedCalendarScopes(
  role: UserRole,
): Array<'personal' | 'department' | 'company' | 'holding'> {
  if (hasPermission(role, 'calendar:manage_holding')) {
    return ['holding', 'company', 'department', 'personal'];
  }
  if (hasPermission(role, 'calendar:manage_department')) {
    return ['department', 'personal'];
  }
  return ['personal'];
}

export function canEditCalendarEvent(
  role: UserRole,
  currentUserId: string,
  eventScope: 'holding' | 'company' | 'department' | 'personal',
  createdByUserId: string,
): boolean {
  if (eventScope === 'personal') return createdByUserId === currentUserId;
  if (role === 'admin') return true;
  if (eventScope === 'holding' || eventScope === 'company') {
    return hasPermission(role, 'calendar:manage_holding');
  }
  return hasPermission(role, 'calendar:manage_department');
}
