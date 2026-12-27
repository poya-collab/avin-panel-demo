import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileText, Paperclip, Plus, Send, Users, X } from 'lucide-react';
import type { ChatAttachment, PortalDatabase } from '../types';
import { chatService } from '../services/chatService';
import { generateId, toPersianDigits } from '../utils/persian';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';

interface MessagesPageProps {
  db: PortalDatabase;
  currentUserId: string;
}

export function MessagesPage({ db, currentUserId }: MessagesPageProps) {
  const existingEmployeeIds = new Set(db.employees.map((e) => e.id));
  const userThreads = chatService.getThreadsForUser(db.chatThreads, currentUserId).filter((thr) => {
    if (thr.type === 'direct') {
      const peerId = thr.participantIds.find((id) => id !== currentUserId);
      return Boolean(peerId && existingEmployeeIds.has(peerId));
    }
    // Keep group threads only when at least one other real employee belongs to them
    return thr.participantIds.some((id) => id !== currentUserId && existingEmployeeIds.has(id));
  });
  const [activeThreadId, setActiveThreadId] = useState(userThreads[0]?.id ?? '');
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([currentUserId]);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeThread = userThreads.find((t) => t.id === activeThreadId) ?? userThreads[0];
  const threadMessages = db.chatMessages.filter((m) => m.threadId === activeThread?.id);

  useEffect(() => {
    if (activeThread?.id) {
      chatService.markThreadRead(activeThread.id);
    }
  }, [activeThread?.id]);

  useEffect(() => {
    setDraft('');
    setPendingAttachment(null);
    setChatError('');
  }, [activeThreadId]);

  const handleSend = () => {
    if (!activeThread) return;
    if (!draft.trim() && !pendingAttachment) return;
    try {
      chatService.sendMessage(
        activeThread.id,
        currentUserId,
        draft,
        pendingAttachment ?? undefined,
      );
      setDraft('');
      setChatError('');
      setPendingAttachment(null);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'خطا در ارسال پیام');
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel =
      kb > 1024 ? `${toPersianDigits((kb / 1024).toFixed(1))} MB` : `${toPersianDigits(kb)} KB`;
    setPendingAttachment({
      id: generateId('att'),
      fileName: file.name,
      sizeLabel,
      fileType: file.name.split('.').pop()?.toUpperCase() || 'FILE',
    });
  };

  const handleCreateGroup = () => {
    if (!groupName.trim()) return;
    const created = chatService.createGroupThread(groupName, [currentUserId, ...selectedMembers]);
    setActiveThreadId(created.id);
    setMobileView('chat');
    setGroupName('');
    setSelectedMembers([currentUserId]);
    setGroupModalOpen(false);
  };

  return (
    <div className="flex h-[calc(100vh-11.5rem)] min-h-[460px] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:grid md:h-[calc(100vh-10rem)] md:grid-cols-12 animate-fade-up">
      {/* Threads List (toggleable on mobile so zero horizontal overflow) */}
      <aside
        className={`${
          mobileView === 'list' ? 'flex' : 'hidden'
        } min-h-0 min-w-0 flex-1 flex-col bg-slate-50/70 md:col-span-4 md:flex md:border-l md:border-slate-200`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">گفتگوها</h2>
          <button
            type="button"
            onClick={() => setGroupModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-900"
          >
            <Plus className="h-3.5 w-3.5" />
            گروه جدید
          </button>
        </div>

        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {userThreads.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-5 py-10 text-center">
              <Users className="mb-2 h-8 w-8 text-slate-300" />
              <p className="text-xs font-bold text-slate-700">هنوز گفتگویی ثبت نشده است</p>
              <p className="mt-1 text-[11px] leading-5 text-slate-400">
                از دکمه «گروه جدید» یا پروفایل همکاران در چارت سازمانی برای شروع گفتگو استفاده کنید.
              </p>
            </div>
          ) : (
            userThreads.map((thr) => {
              const active = thr.id === activeThread?.id;
              const lastMsg = [...db.chatMessages].reverse().find((m) => m.threadId === thr.id);
              const otherEmpId = thr.participantIds.find((id) => id !== currentUserId);
              const otherEmp = db.employees.find((e) => e.id === otherEmpId);

              return (
                <button
                  key={thr.id}
                  type="button"
                  onClick={() => {
                    setActiveThreadId(thr.id);
                    setMobileView('chat');
                  }}
                  className={`flex w-full min-w-0 items-center gap-3 px-4 py-3 text-right transition ${
                    active ? 'bg-white shadow-xs' : 'hover:bg-white/60'
                  }`}
                >
                  {thr.type === 'group' ? (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-900 text-white">
                      <Users className="h-4 w-4" />
                    </div>
                  ) : (
                    <Avatar
                      initials={otherEmp?.avatarInitials ?? 'هم'}
                      styleIndex={otherEmp?.avatarStyle}
                      photoUrl={otherEmp?.avatarPhotoUrl}
                      size="sm"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-900">
                        {chatService.getThreadDisplayTitle(thr, currentUserId, db.employees)}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                        {thr.lastMessageAt}
                      </span>
                    </div>
                    {thr.type === 'direct' && otherEmp?.handle && (
                      <div dir="ltr" className="text-right font-mono text-[10px] text-slate-400">
                        @{otherEmp.handle}
                      </div>
                    )}
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {lastMsg?.text ?? 'بدون پیام'}
                    </p>
                  </div>
                  {thr.unreadCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-950 tabular-nums">
                      {toPersianDigits(thr.unreadCount)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Panel */}
      <section
        className={`${
          mobileView === 'chat' ? 'flex' : 'hidden'
        } min-h-0 min-w-0 flex-1 flex-col md:col-span-8 md:flex`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3 md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 md:hidden"
              aria-label="بازگشت به لیست گفتگوها"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900">
                {activeThread
                  ? chatService.getThreadDisplayTitle(activeThread, currentUserId, db.employees)
                  : 'انتخاب گفتگو'}
              </h3>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {!activeThread
                  ? 'گفتگویی برای نمایش انتخاب نشده است'
                  : activeThread.type === 'group'
                    ? `${toPersianDigits(activeThread.participantIds.length)} عضو فعال`
                    : (() => {
                        const peerId = activeThread.participantIds.find(
                          (id) => id !== currentUserId,
                        );
                        const peer = db.employees.find((e) => e.id === peerId);
                        return peer?.handle ? `@${peer.handle}` : 'گفتگوی خصوصی';
                      })()}
              </p>
            </div>
          </div>
          {activeThread && (
            <span className="hidden shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
              ارسال پیوست فعال
            </span>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-3.5 md:p-5">
          {!activeThread ? (
            <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
              برای شروع مکالمه، از منوی گفتگوها یک مخاطب یا گروه جدید ایجاد کنید.
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isMe = msg.senderId === currentUserId;
              const sender = db.employees.find((e) => e.id === msg.senderId);
              return (
                <div
                  key={msg.id}
                  className={`flex min-w-0 items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  {!isMe && (
                    <Avatar
                      initials={sender?.avatarInitials ?? 'هم'}
                      styleIndex={sender?.avatarStyle}
                      photoUrl={sender?.avatarPhotoUrl}
                      size="xs"
                    />
                  )}
                  <div
                    className={`max-w-[82%] min-w-0 break-words rounded-2xl px-3.5 py-2.5 text-xs leading-6 shadow-xs md:max-w-[75%] md:px-4 ${
                      isMe
                        ? 'rounded-bl-md bg-slate-900 text-white'
                        : 'rounded-br-md border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {!isMe && activeThread?.type === 'group' && (
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold text-blue-900">
                        <span>{sender?.fullName}</span>
                        {sender?.handle && (
                          <span dir="ltr" className="font-mono font-normal text-slate-400">
                            @{sender.handle}
                          </span>
                        )}
                      </div>
                    )}
                    <p>{msg.text}</p>
                    {msg.attachment && (
                      <div
                        title="دانلود پیوست پس از اتصال ذخیره‌سازی سرور (فاز ۲) فعال می‌شود."
                        className={`mt-2 flex min-w-0 flex-wrap items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] ${
                          isMe ? 'bg-white/10 text-sky-100' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{msg.attachment.fileName}</span>
                        <span className="shrink-0 opacity-75">{msg.attachment.sizeLabel}</span>
                        <span
                          className={`mr-auto shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                            isMe ? 'bg-white/15 text-amber-200' : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          دانلود در فاز ۲
                        </span>
                      </div>
                    )}
                    <div
                      className={`mt-1 text-[10px] tabular-nums ${
                        isMe ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="min-w-0 border-t border-slate-200 bg-white p-2.5 md:p-3.5">
          {pendingAttachment && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-sky-50 px-3 py-1.5 text-xs text-blue-900">
              <span className="flex min-w-0 items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {pendingAttachment.fileName} ({pendingAttachment.sizeLabel})
                </span>
              </span>
              <button type="button" onClick={() => setPendingAttachment(null)} className="shrink-0">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {chatError && (
            <p className="mb-2 rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-800">
              {chatError}
            </p>
          )}
          <div className="flex min-w-0 items-center gap-1.5 md:gap-2">
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="آپلود پیوست"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder="پیام خود را بنویسید..."
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white md:px-4"
            />
            <button
              type="button"
              onClick={handleSend}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white hover:bg-blue-900 md:px-4"
            >
              <Send className="h-3.5 w-3.5" />
              <span>ارسال</span>
            </button>
          </div>
        </div>
      </section>

      {/* New Group Modal */}
      <Modal
        isOpen={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title="ایجاد گروه گفتگوی جدید"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">نام گروه</label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="مثلاً کارگروه نمایشگاه ایران‌فارما"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">انتخاب اعضا</label>
            <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 p-2">
              {db.employees
                .filter((e) => e.id !== currentUserId)
                .map((emp) => {
                  const checked = selectedMembers.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMembers((prev) =>
                            checked ? prev.filter((id) => id !== emp.id) : [...prev, emp.id],
                          )
                        }
                        className="h-4 w-4 accent-blue-900"
                      />
                      <span className="font-bold text-slate-800">{emp.fullName}</span>
                      <span className="text-[11px] text-slate-500">— {emp.primaryTitle}</span>
                    </label>
                  );
                })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGroupModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleCreateGroup}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white"
            >
              ساخت گروه
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
