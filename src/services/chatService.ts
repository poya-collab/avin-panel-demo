import type { ChatAttachment, ChatMessage, ChatThread } from '../types';
import { formatTimeNowFa, generateId } from '../utils/persian';
import { chatMessageSchema } from '../utils/schemas';
import { dataStore } from './dataStore';

export const chatService = {
  ensureDirectThread(currentUserId: string, targetEmployeeId: string): ChatThread {
    const db = dataStore.getState();
    const existing = db.chatThreads.find(
      (t) =>
        t.type === 'direct' &&
        t.participantIds.includes(currentUserId) &&
        t.participantIds.includes(targetEmployeeId),
    );
    if (existing) return existing;

    const target = db.employees.find((e) => e.id === targetEmployeeId);
    const created: ChatThread = {
      id: generateId('thr'),
      title: target?.fullName ?? 'گفتگوی خصوصی',
      type: 'direct',
      participantIds: [currentUserId, targetEmployeeId],
      unreadCount: 0,
      lastMessageAt: formatTimeNowFa(),
    };
    dataStore.update((current) => ({
      ...current,
      chatThreads: [created, ...current.chatThreads],
    }));
    return created;
  },

  createGroupThread(title: string, participantIds: string[]): ChatThread {
    const cleanTitle = title.trim() || 'گروه جدید';
    const created: ChatThread = {
      id: generateId('thr'),
      title: cleanTitle,
      type: 'group',
      participantIds: Array.from(new Set(participantIds)),
      unreadCount: 0,
      lastMessageAt: formatTimeNowFa(),
    };
    dataStore.update((current) => ({
      ...current,
      chatThreads: [created, ...current.chatThreads],
    }));
    return created;
  },

  sendMessage(
    threadId: string,
    senderId: string,
    text: string,
    attachment?: ChatAttachment,
  ): ChatMessage {
    const parsed = chatMessageSchema.parse({
      text: text.trim() || (attachment ? `پیوست فایل: ${attachment.fileName}` : ''),
    });
    const now = formatTimeNowFa();
    const created: ChatMessage = {
      id: generateId('msg'),
      threadId,
      senderId,
      text: parsed.text,
      timestamp: now,
      attachment,
    };
    dataStore.update((current) => ({
      ...current,
      chatMessages: [...current.chatMessages, created],
      chatThreads: current.chatThreads.map((t) =>
        t.id === threadId ? { ...t, lastMessageAt: now, unreadCount: 0 } : t,
      ),
    }));
    return created;
  },

  markThreadRead(threadId: string): void {
    dataStore.update((current) => ({
      ...current,
      chatThreads: current.chatThreads.map((t) =>
        t.id === threadId ? { ...t, unreadCount: 0 } : t,
      ),
    }));
  },
};
