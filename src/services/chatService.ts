import type { ChatAttachment, ChatMessage, ChatThread, Employee } from '../types';
import { formatTimeNowFa, generateId } from '../utils/persian';
import { chatMessageSchema } from '../utils/schemas';
import { dataStore } from './dataStore';

export const chatService = {
  getThreadsForUser(threads: ChatThread[], userId: string): ChatThread[] {
    return threads.filter((t) => t.participantIds.includes(userId));
  },

  getThreadDisplayTitle(
    thread: ChatThread | undefined,
    currentUserId: string,
    employees: Employee[],
  ): string {
    if (!thread) return '';
    if (thread.type === 'group') return thread.title;
    const otherId = thread.participantIds.find((id) => id !== currentUserId);
    const other = employees.find((e) => e.id === otherId);
    return other?.fullName ?? thread.title;
  },

  ensureDirectThread(currentUserId: string, targetEmployeeId: string): ChatThread {
    if (!targetEmployeeId || currentUserId === targetEmployeeId) {
      throw new Error('امکان ایجاد گفتگوی خصوصی با خودتان وجود ندارد.');
    }
    const db = dataStore.getState();
    const target = db.employees.find((e) => e.id === targetEmployeeId);
    if (!target) {
      throw new Error('همکار مورد نظر یافت نشد.');
    }
    const existing = db.chatThreads.find(
      (t) =>
        t.type === 'direct' &&
        t.participantIds.includes(currentUserId) &&
        t.participantIds.includes(targetEmployeeId),
    );
    if (existing) return existing;

    const created: ChatThread = {
      id: generateId('thr'),
      title: target.fullName,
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
    const uniqueSorted = Array.from(new Set(participantIds.filter(Boolean))).sort();
    const signature = uniqueSorted.join('|');
    const existing = dataStore.getState().chatThreads.find((t) => {
      if (t.type !== 'group') return false;
      const threadSig = Array.from(new Set(t.participantIds)).sort().join('|');
      return threadSig === signature;
    });
    if (existing) return existing;

    const cleanTitle = title.trim() || 'گروه جدید';
    const created: ChatThread = {
      id: generateId('thr'),
      title: cleanTitle,
      type: 'group',
      participantIds: uniqueSorted,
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
    const db = dataStore.getState();
    const thread = db.chatThreads.find((t) => t.id === threadId);
    if (!thread || !thread.participantIds.includes(senderId)) {
      throw new Error('شما عضو این گفتگو نیستید.');
    }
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
