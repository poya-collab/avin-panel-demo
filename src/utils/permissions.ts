import type { UserRole } from '../types';

/**
 * RBAC Permission Matrix (Phase 1 — Client-Side UI/UX Flow Only)
 *
 * SECURITY WARNING:
 * Client-side role checks MUST NEVER be treated as real authorization.
 * They only control UI visibility and interactive demo flows in Phase 1.
 * In Phase 2, every permission check MUST be enforced server-side against
 * verified session tokens (HttpOnly cookies / signed JWT) and logged in an audit trail.
 */

export type Permission =
  | 'org:manage'
  | 'role:assign_admin'
  | 'events:manage'
  | 'academy:manage'
  | 'sop:manage'
  | 'course:restricted_view'
  | 'resume_bank:view'
  | 'resume_bank:edit'
  | 'profile:edit_own'
  | 'ai_hub:access'
  | 'chat:access'
  | 'demo:reset';

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    'org:manage',
    'role:assign_admin',
    'events:manage',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'resume_bank:view',
    'resume_bank:edit',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
    'demo:reset',
  ],
  manager: [
    'events:manage',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'resume_bank:view',
    'resume_bank:edit',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
  ],
  hr: [
    'org:manage',
    'academy:manage',
    'sop:manage',
    'course:restricted_view',
    'resume_bank:view',
    'resume_bank:edit',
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
