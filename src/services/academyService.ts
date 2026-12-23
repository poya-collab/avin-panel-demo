import type {
  Candidate,
  CandidateEvaluation,
  CandidateStatus,
  CandidateTag,
  Course,
  SopDocument,
  StoredFile,
} from '../types';
import { formatJalaliDisplay, formatJalaliKey, getTodayJalali } from '../utils/jalali';
import { formatTodayIso, generateId } from '../utils/persian';
import {
  candidateCreateSchema,
  candidateEvaluationSchema,
  candidateImportSchema,
  candidateUpdateSchema,
  courseSchema,
  sopSchema,
  type CandidateCreateInput,
  type CandidateEvaluationInput,
  type CourseInput,
  type SopInput,
} from '../utils/schemas';
import { dataStore } from './dataStore';

export const academyService = {
  addCourse(input: CourseInput, attachments: StoredFile[] = []): Course {
    const parsed = courseSchema.parse(input);
    const created: Course = {
      id: generateId('crs'),
      ...parsed,
      attachments,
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

  updateCourse(id: string, input: CourseInput, attachments?: StoredFile[]): void {
    const parsed = courseSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.map((c) =>
        c.id === id
          ? {
              ...c,
              ...parsed,
              attachments: attachments ?? c.attachments,
            }
          : c,
      ),
    }));
  },

  addCourseAttachment(courseId: string, file: StoredFile): void {
    dataStore.update((db) => ({
      ...db,
      courses: db.courses.map((c) =>
        c.id === courseId ? { ...c, attachments: [...c.attachments, file] } : c,
      ),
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

  addSop(input: SopInput, attachments: StoredFile[] = []): SopDocument {
    const parsed = sopSchema.parse(input);
    const created: SopDocument = {
      id: generateId('sop'),
      ...parsed,
      attachments,
      acknowledgedBy: {},
    };
    dataStore.update((db) => ({
      ...db,
      sops: [created, ...db.sops],
    }));
    return created;
  },

  updateSop(id: string, input: SopInput, attachments?: StoredFile[]): void {
    const parsed = sopSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      sops: db.sops.map((s) =>
        s.id === id
          ? {
              ...s,
              ...parsed,
              attachments: attachments ?? s.attachments,
            }
          : s,
      ),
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

  acknowledgeSop(sopId: string, employeeId: string): void {
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    dataStore.update((db) => ({
      ...db,
      sops: db.sops.map((s) => {
        if (s.id !== sopId) return s;
        const current = s.acknowledgedBy ?? {};
        if (current[employeeId]) return s;
        return {
          ...s,
          acknowledgedBy: { ...current, [employeeId]: todayDisplay },
        };
      }),
    }));
  },

  updateCandidate(
    id: string,
    status: CandidateStatus,
    interviewNotes: string,
    rating: number,
    tags: CandidateTag[],
    actorName: string,
  ): void {
    const parsed = candidateUpdateSchema.parse({ status, interviewNotes, rating, tags });
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));

    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) =>
        cand.id === id
          ? {
              ...cand,
              status: parsed.status,
              interviewNotes: parsed.interviewNotes,
              // Preserve auto-computed multi-interviewer average when independent evaluations exist
              rating:
                cand.evaluations.length > 0
                  ? Math.round(
                      cand.evaluations.reduce((sum, item) => sum + item.score, 0) /
                        cand.evaluations.length,
                    )
                  : parsed.rating,
              tags: parsed.tags,
              statusHistory: [
                ...cand.statusHistory,
                {
                  id: generateId('hist'),
                  status: parsed.status,
                  note: parsed.interviewNotes,
                  changedBy: actorName,
                  changedAt: todayDisplay,
                },
              ],
            }
          : cand,
      ),
    }));
  },

  attachCandidateResume(candidateId: string, file: StoredFile): void {
    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) =>
        cand.id === candidateId ? { ...cand, resumeFile: file } : cand,
      ),
    }));
  },

  addCandidate(input: CandidateCreateInput, actorName: string, resumeFile?: StoredFile): Candidate {
    const parsed = candidateCreateSchema.parse(input);
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    const created: Candidate = {
      id: generateId('cand'),
      fullName: parsed.fullName,
      targetRole: parsed.targetRole,
      departmentName: parsed.departmentName,
      companyId: parsed.companyId,
      email: parsed.email,
      phone: parsed.phone,
      experienceYears: parsed.experienceYears,
      education: parsed.education,
      skills: parsed.skills,
      linkedinUrl: parsed.linkedinUrl || undefined,
      appliedDate: todayDisplay,
      status: 'interviewing',
      rating: 3,
      tags: ['تخصصی'],
      interviewNotes: 'پرونده متقاضی ثبت شد و در انتظار ارزیابی مصاحبه‌کنندگان است.',
      reviewerName: actorName,
      resumeFile,
      evaluations: [],
      statusHistory: [
        {
          id: generateId('hist'),
          status: 'interviewing',
          note: 'ثبت پرونده متقاضی جدید در رزومه‌بانک',
          changedBy: actorName,
          changedAt: todayDisplay,
        },
      ],
    };
    dataStore.update((db) => ({
      ...db,
      candidates: [created, ...db.candidates],
    }));
    return created;
  },

  updateCandidateSkills(candidateId: string, skills: string[]): void {
    const cleaned = Array.from(new Set(skills.map((s) => s.trim()).filter(Boolean))).slice(0, 20);
    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) =>
        cand.id === candidateId ? { ...cand, skills: cleaned } : cand,
      ),
    }));
  },

  addCandidateEvaluation(
    candidateId: string,
    input: CandidateEvaluationInput,
  ): CandidateEvaluation {
    const parsed = candidateEvaluationSchema.parse(input);
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    const evaluation: CandidateEvaluation = {
      id: generateId('eval'),
      ...parsed,
      dateJalali: todayDisplay,
    };
    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) => {
        if (cand.id !== candidateId) return cand;
        const nextEvaluations = [evaluation, ...cand.evaluations];
        const avg = Math.round(
          nextEvaluations.reduce((sum, item) => sum + item.score, 0) / nextEvaluations.length,
        );
        return {
          ...cand,
          evaluations: nextEvaluations,
          rating: avg,
          reviewerName: parsed.evaluatorName,
          interviewNotes: parsed.note,
        };
      }),
    }));
    return evaluation;
  },

  setCandidateInterviewDate(
    candidateId: string,
    dateJalali: string,
    interviewerNames?: string[],
  ): void {
    dataStore.update((db) => ({
      ...db,
      candidates: db.candidates.map((cand) =>
        cand.id === candidateId
          ? {
              ...cand,
              scheduledInterviewDate: dateJalali,
              scheduledInterviewers: interviewerNames ?? cand.scheduledInterviewers,
            }
          : cand,
      ),
    }));
  },

  importCandidate(raw: Record<string, unknown>, actorName: string): Candidate {
    const parsed = candidateImportSchema.parse(raw);
    const todayDisplay = formatJalaliDisplay(formatJalaliKey(getTodayJalali()));
    const created: Candidate = {
      id: generateId('cand'),
      fullName: parsed.fullName,
      targetRole: parsed.targetRole,
      departmentName: parsed.departmentName,
      companyId: parsed.companyId,
      email: parsed.email,
      phone: parsed.phone,
      experienceYears: parsed.experienceYears,
      education: parsed.education,
      skills: [],
      appliedDate: todayDisplay,
      status: parsed.status,
      rating: 3,
      tags: ['ذخیره استعداد'],
      interviewNotes: 'واردشده از طریق مرکز ورود اطلاعات (Excel/CSV)',
      reviewerName: actorName,
      evaluations: [],
      statusHistory: [
        {
          id: generateId('hist'),
          status: parsed.status,
          note: 'ثبت گروهی از فایل اکسل',
          changedBy: actorName,
          changedAt: todayDisplay,
        },
      ],
    };
    dataStore.update((db) => ({
      ...db,
      candidates: [created, ...db.candidates],
    }));
    return created;
  },
};
