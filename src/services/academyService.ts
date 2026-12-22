import type { CandidateStatus, Course, SopDocument } from '../types';
import { formatTodayIso, generateId } from '../utils/persian';
import {
  candidateUpdateSchema,
  courseSchema,
  sopSchema,
  type CourseInput,
  type SopInput,
} from '../utils/schemas';
import { dataStore } from './dataStore';

export const academyService = {
  addCourse(input: CourseInput): Course {
    const parsed = courseSchema.parse(input);
    const created: Course = {
      id: generateId('crs'),
      ...parsed,
      publishedDate: formatTodayIso(),
      viewCount: 1,
      completedByUserIds: [],
    };
    dataStore.update((db) => ({
      ...db,
      courses: [created, ...db.courses],
    }));
    return created;
  },

  updateCourse(id: string, input: CourseInput): void {
    const parsed = courseSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.map((c) => (c.id === id ? { ...c, ...parsed } : c)),
    }));
  },

  deleteCourse(id: string): void {
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.filter((c) => c.id !== id),
    }));
  },

  incrementCourseView(courseId: string): void {
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.map((c) =>
        c.id === courseId ? { ...c, viewCount: c.viewCount + 1 } : c,
      ),
    }));
  },

  toggleCourseCompleted(courseId: string, userId: string): void {
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.map((c) => {
        if (c.id !== courseId) return c;
        const exists = c.completedByUserIds.includes(userId);
        return {
          ...c,
          completedByUserIds: exists
            ? c.completedByUserIds.filter((uid) => uid !== userId)
            : [...c.completedByUserIds, userId],
        };
      }),
    }));
  },

  addSop(input: SopInput): SopDocument {
    const parsed = sopSchema.parse(input);
    const created: SopDocument = {
      id: generateId('sop'),
      ...parsed,
    };
    dataStore.update((db) => ({
      ...db,
      sops: [created, ...db.sops],
    }));
    return created;
  },

  updateSop(id: string, input: SopInput): void {
    const parsed = sopSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      sops: db.sops.map((s) => (s.id === id ? { ...s, ...parsed } : s)),
    }));
  },

  deleteSop(id: string): void {
    dataStore.update((db) => ({
      ...db,
      sops: db.sops.filter((s) => s.id !== id),
    }));
  },

  toggleSopPinned(id: string): void {
    dataStore.update((db) => ({
      ...db,
      sops: db.sops.map((s) => (s.id === id ? { ...s, isPinned: !s.isPinned } : s)),
    }));
  },

  updateCandidate(id: string, status: CandidateStatus, interviewNotes: string): void {
    const parsed = candidateUpdateSchema.parse({ status, interviewNotes });
    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) =>
        cand.id === id
          ? {
              ...cand,
              status: parsed.status,
              interviewNotes: parsed.interviewNotes,
            }
          : cand,
      ),
    }));
  },
};
