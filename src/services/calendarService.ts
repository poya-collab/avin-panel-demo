import type { CalendarEvent, NewsEvent, UserRole } from '../types';
import {
  canEditCalendarEvent,
  getAllowedCalendarScopes,
  hasPermission,
  type PermissionOverrides,
} from '../utils/permissions';
import { formatJalaliKey, getTodayJalali, parsePersianDateLabelToJalaliKey } from '../utils/jalali';
import { generateId } from '../utils/persian';
import { calendarEventSchema, type CalendarEventInput } from '../utils/schemas';
import { dataStore } from './dataStore';

export const calendarService = {
  getVisibleEvents(
    events: CalendarEvent[],
    currentUserId: string,
    activeRole: UserRole,
    activeCompanyId: string | 'all',
    userCompanyIds: string[],
    userDepartmentNames: string[] = [],
  ): CalendarEvent[] {
    return events.filter((evt) => {
      // Restrict interview events strictly to admin, hr, creator, and invited interviewers
      const isInterviewEvent = evt.isInterview || evt.title.startsWith('مصاحبه ');
      if (isInterviewEvent) {
        const invited = evt.invitedEmployeeIds ?? [];
        const isAllowed =
          activeRole === 'admin' ||
          activeRole === 'hr' ||
          evt.createdByUserId === currentUserId ||
          invited.includes(currentUserId);
        if (!isAllowed) return false;
      }

      // Visibility by global company context
      if (activeCompanyId !== 'all') {
        if (evt.companyId !== 'group' && evt.companyId !== activeCompanyId) {
          return false;
        }
      }

      // Visibility by role & scope
      if (evt.scope === 'holding') return true;
      if (evt.scope === 'personal') return evt.createdByUserId === currentUserId;
      if (evt.createdByUserId === currentUserId) return true;
      if (evt.invitedEmployeeIds?.includes(currentUserId)) return true;
      if (activeRole === 'admin' || activeRole === 'hr') return true;

      if (evt.scope === 'department' && evt.departmentName) {
        const normDept = evt.departmentName.trim().toLowerCase();
        const inDept = userDepartmentNames.some(
          (name) =>
            name.trim().toLowerCase() === normDept ||
            name.toLowerCase().includes(normDept) ||
            normDept.includes(name.toLowerCase()),
        );
        if (!inDept) return false;
      }

      if (evt.companyId === 'group') return true;
      return userCompanyIds.includes(evt.companyId);
    });
  },

  addEvent(
    input: CalendarEventInput,
    currentUserId: string,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): CalendarEvent {
    const parsed = calendarEventSchema.parse(input);
    const allowedScopes = getAllowedCalendarScopes(activeRole, overrides);
    if (!allowedScopes.includes(parsed.scope)) {
      throw new Error('نقش کاربری شما مجاز به ثبت برنامه در این سطح دسترسی نیست.');
    }

    const created: CalendarEvent = {
      id: generateId('cal'),
      ...parsed,
      createdByUserId: currentUserId,
    };
    dataStore.update((db) => ({
      ...db,
      calendarEvents: [...db.calendarEvents, created],
    }));
    return created;
  },

  updateEvent(
    id: string,
    input: CalendarEventInput,
    currentUserId: string,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): CalendarEvent {
    const parsed = calendarEventSchema.parse(input);
    const db = dataStore.getState();
    const existing = db.calendarEvents.find((e) => e.id === id);
    if (!existing) {
      throw new Error('برنامه مورد نظر یافت نشد.');
    }
    if (
      !canEditCalendarEvent(
        activeRole,
        currentUserId,
        existing.scope,
        existing.createdByUserId,
        overrides,
      )
    ) {
      throw new Error('شما مجوز ویرایش این برنامه را ندارید.');
    }
    const allowedScopes = getAllowedCalendarScopes(activeRole, overrides);
    if (!allowedScopes.includes(parsed.scope)) {
      throw new Error('تغییر سطح دسترسی به این گزینه برای نقش شما مجاز نیست.');
    }

    const updated: CalendarEvent = {
      ...existing,
      ...parsed,
    };
    dataStore.update((current) => ({
      ...current,
      calendarEvents: current.calendarEvents.map((e) => (e.id === id ? updated : e)),
    }));
    return updated;
  },

  deleteEvent(
    id: string,
    currentUserId: string,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): void {
    const db = dataStore.getState();
    const existing = db.calendarEvents.find((e) => e.id === id);
    if (!existing) return;
    if (
      !canEditCalendarEvent(
        activeRole,
        currentUserId,
        existing.scope,
        existing.createdByUserId,
        overrides,
      )
    ) {
      throw new Error('شما مجوز حذف این برنامه را ندارید.');
    }
    dataStore.update((current) => ({
      ...current,
      calendarEvents: current.calendarEvents.filter((e) => e.id !== id),
    }));
  },

  addFromNewsEvent(
    newsEvent: NewsEvent,
    currentUserId: string,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): { event: CalendarEvent; alreadyExisted: boolean } {
    const db = dataStore.getState();
    // Scope duplicate check strictly per user
    const existing = db.calendarEvents.find(
      (e) => e.linkedNewsEventId === newsEvent.id && e.createdByUserId === currentUserId,
    );
    if (existing) {
      return { event: existing, alreadyExisted: true };
    }

    const scope = hasPermission(activeRole, 'calendar:manage_holding', overrides)
      ? newsEvent.companyId === 'group'
        ? 'holding'
        : 'company'
      : 'personal';

    const eventDateKey =
      newsEvent.dateJalali ??
      parsePersianDateLabelToJalaliKey(newsEvent.dateLabel, newsEvent.year) ??
      formatJalaliKey(getTodayJalali());

    const created: CalendarEvent = {
      id: generateId('cal'),
      title: newsEvent.title,
      dateJalali: eventDateKey,
      timeLabel: '10:00',
      location: newsEvent.location,
      description: newsEvent.summary,
      category: 'کنگره و رویداد',
      scope,
      companyId: newsEvent.companyId,
      createdByUserId: currentUserId,
      linkedNewsEventId: newsEvent.id,
      recurrence: 'none',
      reminder: '1d',
    };
    dataStore.update((current) => ({
      ...current,
      calendarEvents: [...current.calendarEvents, created],
    }));
    return { event: created, alreadyExisted: false };
  },
};
