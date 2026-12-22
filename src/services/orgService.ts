import type { CompanyMembership, Department, Employee, EmployeePost, UserRole } from '../types';
import { canAssignRole } from '../utils/permissions';
import { formatTimeNowFa, generateId } from '../utils/persian';
import {
  departmentSchema,
  employeeSchema,
  postCommentSchema,
  profilePostSchema,
  profileUpdateSchema,
  type DepartmentInput,
  type EmployeeInput,
  type ProfileUpdateInput,
} from '../utils/schemas';
import { dataStore } from './dataStore';

function computeInitials(fullName: string): string {
  const parts = fullName
    .replace(/^دکتر\s+/, '')
    .trim()
    .split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`;
  }
  return fullName.slice(0, 2);
}

function assertUniqueEmail(email: string, excludeEmployeeId?: string): void {
  const normalized = email.trim().toLowerCase();
  const conflict = dataStore
    .getState()
    .employees.find(
      (e) => e.id !== excludeEmployeeId && e.email.trim().toLowerCase() === normalized,
    );
  if (conflict) {
    throw new Error('این ایمیل سازمانی قبلاً برای همکار دیگری ثبت شده است.');
  }
}

function assertValidMemberships(memberships: CompanyMembership[], departments: Department[]): void {
  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const seen = new Set<string>();
  let hasPrimary = false;

  for (const m of memberships) {
    const dept = deptMap.get(m.departmentId);
    if (!dept) {
      throw new Error('دپارتمان انتخاب‌شده در ساختار سازمانی وجود ندارد.');
    }
    if (dept.companyId !== m.companyId) {
      throw new Error(`دپارتمان «${dept.name}» متعلق به شرکت انتخاب‌شده نیست.`);
    }
    const key = `${m.companyId}:${m.departmentId}`;
    if (seen.has(key)) {
      throw new Error(`عضویت تکراری در دپارتمان «${dept.name}» مجاز نیست.`);
    }
    seen.add(key);
    if (m.isPrimary) hasPrimary = true;
  }

  if (!hasPrimary) {
    throw new Error('حداقل یک عضویت باید به‌عنوان فعالیت اصلی انتخاب شود.');
  }
}

function hasParentCycle(
  deptId: string,
  candidateParentId: string | null,
  departments: Department[],
): boolean {
  if (!candidateParentId) return false;
  const deptMap = new Map(departments.map((d) => [d.id, d]));
  let cursor: string | null = candidateParentId;
  const visited = new Set<string>();

  while (cursor) {
    if (cursor === deptId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = deptMap.get(cursor)?.parentDepartmentId ?? null;
  }
  return false;
}

export const orgService = {
  addDepartment(input: DepartmentInput): Department {
    const parsed = departmentSchema.parse(input);
    const db = dataStore.getState();

    if (parsed.parentDepartmentId) {
      const parent = db.departments.find((d) => d.id === parsed.parentDepartmentId);
      if (!parent || parent.companyId !== parsed.companyId) {
        throw new Error('واحد بالادست باید متعلق به همان شرکت تابعه باشد.');
      }
    }

    const created: Department = {
      id: generateId('dept'),
      ...parsed,
    };
    dataStore.update((current) => ({
      ...current,
      departments: [...current.departments, created],
    }));
    return created;
  },

  updateDepartment(id: string, input: DepartmentInput): Department {
    const parsed = departmentSchema.parse(input);
    const db = dataStore.getState();
    const existing = db.departments.find((d) => d.id === id);
    if (!existing) {
      throw new Error('دپارتمان مورد نظر یافت نشد.');
    }

    if (hasParentCycle(id, parsed.parentDepartmentId, db.departments)) {
      throw new Error(
        'ساختار سلسله‌مراتبی نامعتبر است (ایجاد چرخه بین والد و زیرمجموعه مجاز نیست).',
      );
    }

    if (parsed.parentDepartmentId) {
      const parent = db.departments.find((d) => d.id === parsed.parentDepartmentId);
      if (!parent || parent.companyId !== parsed.companyId) {
        throw new Error('واحد بالادست باید متعلق به همان شرکت تابعه باشد.');
      }
    }

    if (existing.companyId !== parsed.companyId) {
      const hasMembers = db.employees.some((e) => e.memberships.some((m) => m.departmentId === id));
      const hasChildren = db.departments.some((d) => d.parentDepartmentId === id);
      if (hasMembers || hasChildren) {
        throw new Error('امکان انتقال دپارتمان دارای عضو یا زیرمجموعه به شرکت دیگر وجود ندارد.');
      }
    }

    const updated: Department = { id, ...parsed };
    dataStore.update((current) => ({
      ...current,
      departments: current.departments.map((d) => (d.id === id ? updated : d)),
    }));
    return updated;
  },

  deleteDepartment(id: string): void {
    const db = dataStore.getState();
    const assignedCount = db.employees.filter((e) =>
      e.memberships.some((m) => m.departmentId === id),
    ).length;
    if (assignedCount > 0) {
      throw new Error(
        `امکان حذف وجود ندارد؛ ${assignedCount} همکار در این دپارتمان عضو هستند. ابتدا اعضا را منتقل کنید.`,
      );
    }
    const childCount = db.departments.filter((d) => d.parentDepartmentId === id).length;
    if (childCount > 0) {
      throw new Error(`امکان حذف وجود ندارد؛ این دپارتمان دارای ${childCount} زیرمجموعه فعال است.`);
    }

    dataStore.update((current) => ({
      ...current,
      departments: current.departments.filter((d) => d.id !== id),
    }));
  },

  addEmployee(input: EmployeeInput, actorRole: UserRole): Employee {
    const parsed = employeeSchema.parse(input);
    if (!canAssignRole(actorRole, parsed.systemRole)) {
      throw new Error('فقط مدیر سیستم مجاز به تخصیص نقش «مدیر سیستم» است.');
    }
    const db = dataStore.getState();
    assertUniqueEmail(parsed.email);
    assertValidMemberships(parsed.memberships, db.departments);

    const created: Employee = {
      id: generateId('emp'),
      fullName: parsed.fullName,
      avatarInitials: computeInitials(parsed.fullName),
      avatarColor: parsed.avatarColor,
      email: parsed.email,
      phoneExt: parsed.phoneExt,
      systemRole: parsed.systemRole,
      primaryTitle: parsed.primaryTitle,
      bio: parsed.bio,
      officialJobDescription: parsed.officialJobDescription,
      joinDate: parsed.joinDate,
      birthMonthDay: '06-15',
      age: parsed.age,
      daysAtCompany: 1,
      achievements: ['همکار تازه‌وارد گروه دارویی اوین'],
      memberships: parsed.memberships,
      certificates: [],
      posts: [],
    };
    dataStore.update((current) => ({
      ...current,
      employees: [...current.employees, created],
    }));
    return created;
  },

  updateEmployee(id: string, input: EmployeeInput, actorRole: UserRole): void {
    const parsed = employeeSchema.parse(input);
    const db = dataStore.getState();
    const existing = db.employees.find((emp) => emp.id === id);
    if (!existing) {
      throw new Error('همکار مورد نظر یافت نشد.');
    }
    if (
      (parsed.systemRole === 'admin' || existing.systemRole === 'admin') &&
      parsed.systemRole !== existing.systemRole &&
      !canAssignRole(actorRole, 'admin')
    ) {
      throw new Error('فقط مدیر سیستم مجاز به تغییر نقش «مدیر سیستم» است.');
    }
    assertUniqueEmail(parsed.email, id);
    assertValidMemberships(parsed.memberships, db.departments);

    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((emp) =>
        emp.id === id
          ? {
              ...emp,
              fullName: parsed.fullName,
              avatarInitials: computeInitials(parsed.fullName),
              avatarColor: parsed.avatarColor,
              email: parsed.email,
              phoneExt: parsed.phoneExt,
              systemRole: parsed.systemRole,
              primaryTitle: parsed.primaryTitle,
              bio: parsed.bio,
              officialJobDescription: parsed.officialJobDescription,
              joinDate: parsed.joinDate,
              age: parsed.age,
              memberships: parsed.memberships,
            }
          : emp,
      ),
    }));
  },

  deleteEmployee(id: string): void {
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.filter((emp) => emp.id !== id),
      departments: db.departments.map((d) =>
        d.headEmployeeId === id ? { ...d, headEmployeeId: null } : d,
      ),
    }));
  },

  updateOwnProfile(employeeId: string, input: ProfileUpdateInput): void {
    const parsed = profileUpdateSchema.parse(input);
    assertUniqueEmail(parsed.email, employeeId);

    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === employeeId
          ? {
              ...emp,
              bio: parsed.bio,
              email: parsed.email,
              avatarColor: parsed.avatarColor,
            }
          : emp,
      ),
    }));
  },

  addProfilePost(profileOwnerId: string, authorId: string, content: string): void {
    const parsed = profilePostSchema.parse({ content });
    const newPost: EmployeePost = {
      id: generateId('post'),
      authorId,
      content: parsed.content,
      createdAt: `امروز ${formatTimeNowFa()}`,
      likes: 0,
      likedByMe: false,
      comments: [],
    };
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === profileOwnerId ? { ...emp, posts: [newPost, ...emp.posts] } : emp,
      ),
    }));
  },

  togglePostLike(profileOwnerId: string, postId: string): void {
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === profileOwnerId
          ? {
              ...emp,
              posts: emp.posts.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      likedByMe: !p.likedByMe,
                      likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
                    }
                  : p,
              ),
            }
          : emp,
      ),
    }));
  },

  addPostComment(profileOwnerId: string, postId: string, authorId: string, text: string): void {
    const parsed = postCommentSchema.parse({ text });
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === profileOwnerId
          ? {
              ...emp,
              posts: emp.posts.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      comments: [
                        ...p.comments,
                        {
                          id: generateId('cmt'),
                          authorId,
                          text: parsed.text,
                          createdAt: `هم‌اکنون (${formatTimeNowFa()})`,
                        },
                      ],
                    }
                  : p,
              ),
            }
          : emp,
      ),
    }));
  },
};
