import type { CalendarEvent, NewsEvent, UserRole } from '../types';
import {
  canEditCalendarEvent,
  getAllowedCalendarScopes,
  hasPermission,
} from '../utils/permissions';
import { formatJalaliKey, getTodayJalali } from '../utils/jalali';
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
  ): CalendarEvent[] {
    return events.filter((evt) => {
      // Visibility by global company context
      if (activeCompanyId !== 'all') {
        if (evt.companyId !== 'group' && evt.companyId !== activeCompanyId) {
          return false;
        }
      }

      // Visibility by role & scope
      if (evt.scope === 'holding') return true;
      if (evt.scope === 'personal') return evt.createdByUserId === currentUserId;
      if (activeRole === 'admin' || activeRole === 'hr') return true;
      if (evt.companyId === 'group') return true;
      return userCompanyIds.includes(evt.companyId);
    });
  },

  addEvent(input: CalendarEventInput, currentUserId: string, activeRole: UserRole): CalendarEvent {
    const parsed = calendarEventSchema.parse(input);
    const allowedScopes = getAllowedCalendarScopes(activeRole);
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
  ): CalendarEvent {
    const parsed = calendarEventSchema.parse(input);
    const db = dataStore.getState();
    const existing = db.calendarEvents.find((e) => e.id === id);
    if (!existing) {
      throw new Error('برنامه مورد نظر یافت نشد.');
    }
    if (
      !canEditCalendarEvent(activeRole, currentUserId, existing.scope, existing.createdByUserId)
    ) {
      throw new Error('شما مجوز ویرایش این برنامه را ندارید.');
    }
    const allowedScopes = getAllowedCalendarScopes(activeRole);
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

  deleteEvent(id: string, currentUserId: string, activeRole: UserRole): void {
    const db = dataStore.getState();
    const existing = db.calendarEvents.find((e) => e.id === id);
    if (!existing) return;
    if (
      !canEditCalendarEvent(activeRole, currentUserId, existing.scope, existing.createdByUserId)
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
  ): { event: CalendarEvent; alreadyExisted: boolean } {
    const db = dataStore.getState();
    const existing = db.calendarEvents.find((e) => e.linkedNewsEventId === newsEvent.id);
    if (existing) {
      return { event: existing, alreadyExisted: true };
    }

    const scope = hasPermission(activeRole, 'calendar:manage_holding')
      ? newsEvent.companyId === 'group'
        ? 'holding'
        : 'company'
      : 'personal';

    const todayKey = formatJalaliKey(getTodayJalali());
    const created: CalendarEvent = {
      id: generateId('cal'),
      title: newsEvent.title,
      dateJalali: todayKey,
      timeLabel: '10:00',
      location: newsEvent.location,
      description: newsEvent.summary,
      category: 'کنگره و رویداد',
      scope,
      companyId: newsEvent.companyId,
      createdByUserId: currentUserId,
      linkedNewsEventId: newsEvent.id,
    };
    dataStore.update((current) => ({
      ...current,
      calendarEvents: [...current.calendarEvents, created],
    }));
    return { event: created, alreadyExisted: false };
  },
};
