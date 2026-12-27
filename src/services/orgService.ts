import type {
  CompanyMembership,
  Department,
  EducationLevel,
  Employee,
  EmployeePost,
  NotificationPrefs,
  StoredFile,
  UserRole,
} from '../types';
import {
  canAssignRole,
  canManageOrgStructure,
  type PermissionOverrides,
} from '../utils/permissions';
import { getTodayJalali } from '../utils/jalali';
import {
  formatTimeNowFa,
  generateId,
  normalizePhoneDigits,
  toPersianDigits,
} from '../utils/persian';
import { buildEmployeeMatchKey, normalizePersianName } from '../utils/textNormalize';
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

/** Computes dynamic tenure in days from an ISO join date (`YYYY-MM-DD`) until today. */
export function computeTenureDays(joinDateIso: string): number {
  if (!joinDateIso) return 1;
  const ms = Date.parse(joinDateIso);
  if (Number.isNaN(ms)) return 1;
  return Math.max(1, Math.floor((Date.now() - ms) / 86_400_000));
}

function computeInitials(fullName: string): string {
  const parts = normalizePersianName(fullName)
    .replace(/^(سرکار\s+|جناب\s+)?(خانم|آقای|آقا)\s+/, '')
    .replace(/^(دکتر|مهندس|استاد)\s+/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`;
  }
  return normalizePersianName(fullName).slice(0, 2);
}

function assertUniqueEmail(email: string, excludeEmployeeId?: string): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const conflict = dataStore
    .getState()
    .employees.find(
      (e) => e.id !== excludeEmployeeId && (e.email ?? '').trim().toLowerCase() === normalized,
    );
  if (conflict) {
    throw new Error(`این ایمیل سازمانی قبلاً برای «${conflict.fullName}» ثبت شده است.`);
  }
}

function assertUniqueHandle(handle: string, excludeEmployeeId?: string): void {
  const normalized = handle.trim().toLowerCase().replace(/^@+/, '');
  const conflict = dataStore
    .getState()
    .employees.find(
      (e) => e.id !== excludeEmployeeId && e.handle.trim().toLowerCase() === normalized,
    );
  if (conflict) {
    throw new Error(`نام کاربری @${normalized} قبلاً توسط همکار دیگری ثبت شده است.`);
  }
}

function assertUniqueMobile(mobilePhone?: string, excludeEmployeeId?: string): void {
  const raw = (mobilePhone ?? '').trim();
  if (!raw) return;
  const normalized = normalizePhoneDigits(raw);
  if (!normalized) return;
  const conflict = dataStore
    .getState()
    .employees.find(
      (e) =>
        e.id !== excludeEmployeeId &&
        Boolean(e.mobilePhone?.trim()) &&
        normalizePhoneDigits(e.mobilePhone ?? '') === normalized,
    );
  if (conflict) {
    throw new Error(`این شماره تلفن همراه قبلاً برای «${conflict.fullName}» ثبت شده است.`);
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
    assertUniqueHandle(parsed.handle);
    assertUniqueMobile(parsed.mobilePhone);
    assertValidMemberships(parsed.memberships, db.departments);

    const normalizedName = normalizePersianName(parsed.fullName);
    const created: Employee = {
      id: generateId('emp'),
      fullName: normalizedName,
      handle: parsed.handle,
      avatarInitials: computeInitials(normalizedName),
      avatarColor: parsed.avatarColor,
      avatarStyle: parsed.avatarStyle ?? 0,
      email: parsed.email,
      phoneExt: parsed.phoneExt,
      directPhone: parsed.directPhone,
      mobilePhone: parsed.mobilePhone,
      linkedinUrl: parsed.linkedinUrl,
      systemRole: parsed.systemRole,
      primaryTitle: parsed.primaryTitle,
      bio: parsed.bio,
      officialJobDescription: parsed.officialJobDescription,
      joinDate: parsed.joinDate,
      birthMonthDay: parsed.birthMonthDay,
      age: parsed.age,
      daysAtCompany: computeTenureDays(parsed.joinDate),
      educationLevel: parsed.educationLevel ?? 'کارشناسی',
      skills: parsed.skills ?? [],
      languages: parsed.languages ?? ['فارسی'],
      officeLocation: parsed.officeLocation ?? 'دفتر مرکزی',
      managerId: parsed.managerId ?? null,
      customFields: parsed.customFields,
      roleHistory: [
        {
          roleTitle: parsed.primaryTitle,
          companyName: 'گروه دارویی اوین',
          period: `${toPersianDigits(getTodayJalali().year)} تاکنون`,
        },
      ],
      achievements: ['همکار تازه‌وارد گروه دارویی اوین'],
      memberships: parsed.memberships,
      certificates: [],
      personalDocuments: [],
      leaveBalanceDays: 20,
      sickLeaveBalanceDays: 10,
      notificationPrefs: {
        birthdayAlerts: true,
        courseReminders: true,
        chatSound: true,
        calendarEmails: true,
      },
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
    assertUniqueHandle(parsed.handle, id);
    assertUniqueMobile(parsed.mobilePhone, id);
    assertValidMemberships(parsed.memberships, db.departments);

    const normalizedName = normalizePersianName(parsed.fullName);
    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((emp) =>
        emp.id === id
          ? {
              ...emp,
              fullName: normalizedName,
              handle: parsed.handle,
              avatarInitials: computeInitials(normalizedName),
              avatarColor: parsed.avatarColor,
              avatarStyle: parsed.avatarStyle ?? emp.avatarStyle,
              email: parsed.email,
              phoneExt: parsed.phoneExt,
              directPhone: parsed.directPhone ?? emp.directPhone,
              mobilePhone: parsed.mobilePhone !== undefined ? parsed.mobilePhone : emp.mobilePhone,
              linkedinUrl: parsed.linkedinUrl ?? emp.linkedinUrl,
              officeLocation: parsed.officeLocation ?? emp.officeLocation,
              systemRole: parsed.systemRole,
              primaryTitle: parsed.primaryTitle,
              bio: parsed.bio,
              officialJobDescription: parsed.officialJobDescription,
              joinDate: parsed.joinDate,
              age: parsed.age,
              daysAtCompany: computeTenureDays(parsed.joinDate),
              managerId: parsed.managerId !== undefined ? parsed.managerId : emp.managerId,
              skills: parsed.skills ?? emp.skills,
              languages: parsed.languages ?? emp.languages,
              memberships: parsed.memberships,
            }
          : emp,
      ),
    }));
  },

  /**
   * Merges non-empty imported HR fields into an existing employee record
   * without overwriting populated fields with blanks or creating duplicates.
   */
  mergeEmployeeData(
    id: string,
    patch: {
      fullName?: string;
      email?: string;
      mobilePhone?: string;
      phoneExt?: string;
      birthMonthDay?: string;
      educationLevel?: EducationLevel;
      customFields?: Record<string, string>;
    },
    actorContext?: {
      actorRole: UserRole;
      actorOverrides?: PermissionOverrides;
      source?: 'import' | 'manual';
    },
  ): { employee: Employee; updatedFields: string[] } {
    if (
      actorContext &&
      !canManageOrgStructure(actorContext.actorRole, actorContext.actorOverrides)
    ) {
      throw new Error('فقط مدیر سیستم و منابع انسانی مجاز به ویرایش یا ورود اطلاعات پرسنل هستند.');
    }
    const db = dataStore.getState();
    const existing = db.employees.find((emp) => emp.id === id);
    if (!existing) {
      throw new Error('همکار مورد نظر برای ادغام یافت نشد.');
    }

    if (actorContext?.source === 'import' && existing.systemRole === 'admin') {
      const incomingEmail = (patch.email ?? '').trim().toLowerCase();
      const currentEmail = (existing.email ?? '').trim().toLowerCase();
      const incomingMobile = (patch.mobilePhone ?? '').trim();
      const currentMobile = (existing.mobilePhone ?? '').trim();
      if (
        (incomingEmail && incomingEmail !== currentEmail) ||
        (incomingMobile &&
          normalizePhoneDigits(incomingMobile) !== normalizePhoneDigits(currentMobile))
      ) {
        throw new Error('تغییر ایمیل یا شماره تلفن مدیر سیستم از طریق ورود اکسل مجاز نیست.');
      }
    }

    const updatedFields: string[] = [];
    const nextEmailRaw = patch.email?.trim() || '';
    const nextEmailLower = nextEmailRaw.toLowerCase();
    const currentEmailLower = (existing.email ?? '').trim().toLowerCase();
    const existingMatchKey = buildEmployeeMatchKey(existing.fullName);
    let emailToSave = existing.email;
    let duplicateEmailIdsToClear = new Set<string>();

    if (nextEmailLower && nextEmailLower !== currentEmailLower) {
      const conflicts = db.employees.filter(
        (e) => e.id !== id && (e.email ?? '').trim().toLowerCase() === nextEmailLower,
      );
      const otherPersonConflict = conflicts.find(
        (c) => !existingMatchKey || buildEmployeeMatchKey(c.fullName) !== existingMatchKey,
      );
      if (otherPersonConflict) {
        throw new Error(
          `این ایمیل سازمانی قبلاً برای «${otherPersonConflict.fullName}» ثبت شده است.`,
        );
      }
      if (conflicts.length > 0) {
        // Same person existed as a pre-fuzzy-merge duplicate stub; move email cleanly to target record
        duplicateEmailIdsToClear = new Set(conflicts.map((c) => c.id));
      }
      emailToSave = nextEmailRaw;
      updatedFields.push('ایمیل');
    }

    const nextMobile = patch.mobilePhone?.trim() || '';
    let mobileToSave = existing.mobilePhone;
    if (nextMobile && nextMobile !== existing.mobilePhone) {
      assertUniqueMobile(nextMobile, id);
      mobileToSave = nextMobile;
      updatedFields.push('تلفن همراه');
    }

    const nextPhoneExt = patch.phoneExt?.trim() || '';
    let phoneExtToSave = existing.phoneExt;
    if (nextPhoneExt && !existing.phoneExt?.trim()) {
      phoneExtToSave = nextPhoneExt;
      updatedFields.push('داخلی');
    }

    const nextBirth = patch.birthMonthDay?.trim() || '';
    let birthToSave = existing.birthMonthDay;
    if (nextBirth && nextBirth !== existing.birthMonthDay) {
      birthToSave = nextBirth;
      updatedFields.push('تاریخ تولد');
    }

    let eduToSave = existing.educationLevel;
    if (patch.educationLevel && patch.educationLevel !== existing.educationLevel) {
      eduToSave = patch.educationLevel;
      updatedFields.push('مدرک تحصیلی');
    }

    const mergedCustomFields: Record<string, string> = { ...(existing.customFields ?? {}) };
    let customChanged = false;
    if (patch.customFields) {
      for (const [k, v] of Object.entries(patch.customFields)) {
        const cleanKey = k.trim().toLowerCase();
        if (cleanKey === 'ردیف' || cleanKey === 'شماره ردیف' || cleanKey === 'row') continue;
        const cleanVal = String(v ?? '').trim();
        if (cleanVal !== '' && mergedCustomFields[k] !== cleanVal) {
          mergedCustomFields[k] = cleanVal;
          customChanged = true;
        }
      }
    }
    if (customChanged) updatedFields.push('فیلدهای تکمیلی');

    const normalizedExistingName = normalizePersianName(existing.fullName);
    if (normalizedExistingName !== existing.fullName) {
      updatedFields.push('نام');
    }

    const updated: Employee = {
      ...existing,
      fullName: normalizedExistingName,
      avatarInitials: computeInitials(normalizedExistingName),
      email: emailToSave,
      mobilePhone: mobileToSave,
      phoneExt: phoneExtToSave,
      birthMonthDay: birthToSave,
      educationLevel: eduToSave,
      customFields: Object.keys(mergedCustomFields).length > 0 ? mergedCustomFields : undefined,
    };

    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((emp) => {
        if (emp.id === id) return updated;
        if (duplicateEmailIdsToClear.has(emp.id)) return { ...emp, email: '' };
        return emp;
      }),
    }));
    return { employee: updated, updatedFields };
  },

  deleteEmployee(id: string, currentUserId?: string): void {
    const db = dataStore.getState();
    const target = db.employees.find((e) => e.id === id);
    if (!target) return;
    if (currentUserId && id === currentUserId) {
      throw new Error('امکان حذف حساب کاربری فعال خودتان وجود ندارد.');
    }
    if (target.systemRole === 'admin') {
      const adminCount = db.employees.filter((e) => e.systemRole === 'admin').length;
      if (adminCount <= 1) {
        throw new Error('امکان حذف آخرین مدیر سیستم فعال وجود ندارد.');
      }
    }
    dataStore.update((current) => ({
      ...current,
      employees: current.employees.filter((emp) => emp.id !== id),
      departments: current.departments.map((d) =>
        d.headEmployeeId === id ? { ...d, headEmployeeId: null } : d,
      ),
    }));
  },

  updateEmployeeRole(employeeId: string, nextRole: UserRole, actorRole: UserRole): void {
    if (actorRole !== 'admin') {
      throw new Error('فقط مدیر سیستم مجاز به تغییر سطح دسترسی همکاران است.');
    }
    const db = dataStore.getState();
    const target = db.employees.find((e) => e.id === employeeId);
    if (!target) {
      throw new Error('همکار مورد نظر یافت نشد.');
    }
    if (target.systemRole === nextRole) return;
    if (target.systemRole === 'admin' && nextRole !== 'admin') {
      const adminCount = db.employees.filter((e) => e.systemRole === 'admin').length;
      if (adminCount <= 1) {
        throw new Error('امکان تغییر سطح دسترسی آخرین مدیر سیستم فعال وجود ندارد.');
      }
    }
    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((emp) =>
        emp.id === employeeId ? { ...emp, systemRole: nextRole } : emp,
      ),
    }));
  },

  setEmployeePermissionOverride(
    employeeId: string,
    permission: import('../types').PermissionKey,
    enabled: boolean,
    actorRole: UserRole,
  ): void {
    if (actorRole !== 'admin') {
      throw new Error('فقط مدیر سیستم مجاز به تغییر ماتریس دسترسی‌ها است.');
    }
    const db = dataStore.getState();
    const target = db.employees.find((e) => e.id === employeeId);
    if (!target) return;
    if (
      target.systemRole === 'admin' &&
      (permission === 'org:manage' || permission === 'role:assign_admin') &&
      !enabled
    ) {
      const remainingAdmins = db.employees.filter(
        (e) =>
          e.id !== employeeId &&
          e.systemRole === 'admin' &&
          e.permissionOverrides?.['org:manage'] !== false,
      ).length;
      if (remainingAdmins === 0) {
        throw new Error('امکان لغو دسترسی مدیریت آخرین مدیر سیستم وجود ندارد.');
      }
    }
    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((emp) =>
        emp.id === employeeId
          ? {
              ...emp,
              permissionOverrides: {
                ...(emp.permissionOverrides ?? {}),
                [permission]: enabled,
              },
            }
          : emp,
      ),
    }));
  },

  removeEmployeeFromDepartment(employeeId: string, departmentId: string): void {
    const db = dataStore.getState();
    const emp = db.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    if (emp.memberships.length <= 1) {
      throw new Error(
        'این همکار فقط در همین دپارتمان عضویت دارد؛ برای انتقال ابتدا واحد دیگری را اضافه کنید یا پروفایل را ویرایش نمایید.',
      );
    }
    const nextMemberships = emp.memberships.filter((m) => m.departmentId !== departmentId);
    if (!nextMemberships.some((m) => m.isPrimary)) {
      nextMemberships[0] = { ...nextMemberships[0], isPrimary: true };
    }
    dataStore.update((current) => ({
      ...current,
      employees: current.employees.map((e) =>
        e.id === employeeId ? { ...e, memberships: nextMemberships } : e,
      ),
      departments: current.departments.map((d) =>
        d.id === departmentId && d.headEmployeeId === employeeId
          ? { ...d, headEmployeeId: null }
          : d,
      ),
    }));
  },

  updateOwnProfile(employeeId: string, input: ProfileUpdateInput): void {
    const parsed = profileUpdateSchema.parse(input);
    assertUniqueEmail(parsed.email, employeeId);
    assertUniqueHandle(parsed.handle, employeeId);

    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === employeeId
          ? {
              ...emp,
              handle: parsed.handle,
              bio: parsed.bio,
              email: parsed.email,
              directPhone: parsed.directPhone ?? emp.directPhone,
              mobilePhone: parsed.mobilePhone ?? emp.mobilePhone,
              phoneExt: parsed.phoneExt,
              linkedinUrl: parsed.linkedinUrl,
              officeLocation: parsed.officeLocation,
              skills: parsed.skills,
              languages: parsed.languages,
              avatarColor: parsed.avatarColor,
              avatarStyle: parsed.avatarStyle,
              avatarPhotoUrl:
                parsed.avatarPhotoUrl !== undefined ? parsed.avatarPhotoUrl : emp.avatarPhotoUrl,
            }
          : emp,
      ),
    }));
  },

  updateNotificationPrefs(employeeId: string, prefs: NotificationPrefs): void {
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === employeeId ? { ...emp, notificationPrefs: prefs } : emp,
      ),
    }));
  },

  addPersonalDocument(employeeId: string, file: StoredFile): void {
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === employeeId
          ? { ...emp, personalDocuments: [file, ...emp.personalDocuments] }
          : emp,
      ),
    }));
  },

  removePersonalDocument(employeeId: string, fileId: string): void {
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
        emp.id === employeeId
          ? { ...emp, personalDocuments: emp.personalDocuments.filter((f) => f.id !== fileId) }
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
