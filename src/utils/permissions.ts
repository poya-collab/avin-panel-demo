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
  | 'events:manage'
  | 'academy:manage'
  | 'sop:manage'
  | 'resume_bank:view'
  | 'resume_bank:edit'
  | 'profile:edit_own'
  | 'ai_hub:access'
  | 'chat:access'
  | 'demo:reset';

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    'org:manage',
    'events:manage',
    'academy:manage',
    'sop:manage',
    'resume_bank:view',
    'resume_bank:edit',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
    'demo:reset',
  ],
  manager: [
    'org:manage',
    'events:manage',
    'academy:manage',
    'sop:manage',
    'resume_bank:view',
    'resume_bank:edit',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
    'demo:reset',
  ],
  hr: [
    'org:manage',
    'events:manage',
    'academy:manage',
    'sop:manage',
    'resume_bank:view',
    'resume_bank:edit',
    'profile:edit_own',
    'ai_hub:access',
    'chat:access',
    'demo:reset',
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

export function canManageOrgStructure(role: UserRole): boolean {
  return hasPermission(role, 'org:manage');
}

export function canManageContent(role: UserRole): boolean {
  return hasPermission(role, 'events:manage') || hasPermission(role, 'academy:manage');
}
