import type { Department, Employee, EmployeePost } from '../types';
import { generateId, toPersianDigits } from '../utils/persian';
import {
  departmentSchema,
  employeeSchema,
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

export const orgService = {
  addDepartment(input: DepartmentInput): Department {
    const parsed = departmentSchema.parse(input);
    const created: Department = {
      id: generateId('dept'),
      ...parsed,
    };
    dataStore.update((db) => ({
      ...db,
      departments: [...db.departments, created],
    }));
    return created;
  },

  updateDepartment(id: string, input: DepartmentInput): Department {
    const parsed = departmentSchema.parse(input);
    const updated: Department = { id, ...parsed };
    dataStore.update((db) => ({
      ...db,
      departments: db.departments.map((d) => (d.id === id ? updated : d)),
    }));
    return updated;
  },

  deleteDepartment(id: string): void {
    dataStore.update((db) => ({
      ...db,
      departments: db.departments
        .filter((d) => d.id !== id)
        .map((d) => (d.parentDepartmentId === id ? { ...d, parentDepartmentId: null } : d)),
      employees: db.employees.map((e) => ({
        ...e,
        memberships: e.memberships.filter((m) => m.departmentId !== id),
      })),
    }));
  },

  addEmployee(input: EmployeeInput): Employee {
    const parsed = employeeSchema.parse(input);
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
    dataStore.update((db) => ({
      ...db,
      employees: [...db.employees, created],
    }));
    return created;
  },

  updateEmployee(id: string, input: EmployeeInput): void {
    const parsed = employeeSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      employees: db.employees.map((emp) =>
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
    const trimmed = content.trim();
    if (!trimmed) return;
    const newPost: EmployeePost = {
      id: generateId('post'),
      authorId,
      content: trimmed,
      createdAt: 'لحظاتی پیش',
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
    const trimmed = text.trim();
    if (!trimmed) return;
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
                          text: trimmed,
                          createdAt: `هم‌اکنون (${toPersianDigits(new Date().getHours())}:${toPersianDigits(String(new Date().getMinutes()).padStart(2, '0'))})`,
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
