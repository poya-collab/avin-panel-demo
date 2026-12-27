import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Paperclip, Send, Users, X } from 'lucide-react';
import type { ChatAttachment, ChatMessage, ChatThread, Employee } from '../../types';
import { chatService } from '../../services/chatService';
import { lockBodyScroll } from '../../utils/bodyScrollLock';
import { generateId, toPersianDigits } from '../../utils/persian';
import { Avatar } from '../ui/Avatar';

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  threads: ChatThread[];
  messages: ChatMessage[];
  employees: Employee[];
  currentUserId: string;
  initialThreadId?: string | null;
  initialDraftText?: string | null;
}

export function ChatDrawer({
  isOpen,
  onClose,
  threads,
  messages,
  employees,
  currentUserId,
  initialThreadId,
  initialDraftText,
}: ChatDrawerProps) {
  const [activeThreadId, setActiveThreadId] = useState<string>(
    initialThreadId ?? threads[0]?.id ?? '',
  );
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appliedInitialRef = useRef<string | null | undefined>(initialThreadId);

  // Only sync to `initialThreadId` when it actually changes, so manual tab switches stay sticky
  useEffect(() => {
    if (initialThreadId && initialThreadId !== appliedInitialRef.current) {
      appliedInitialRef.current = initialThreadId;
      setActiveThreadId(initialThreadId);
    } else if (!activeThreadId && threads[0]) {
      setActiveThreadId(threads[0].id);
    }
  }, [initialThreadId, threads, activeThreadId]);

  useEffect(() => {
    if (isOpen && initialDraftText) {
      setDraft(initialDraftText);
    }
  }, [isOpen, initialDraftText]);

  useEffect(() => {
    if (!isOpen) {
      appliedInitialRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeThreadId) {
      chatService.markThreadRead(activeThreadId);
    }
  }, [isOpen, activeThreadId]);

  useEffect(() => {
    setDraft(initialDraftText ?? '');
    setPendingAttachment(null);
    setChatError('');
  }, [activeThreadId, initialDraftText]);

  useEffect(() => {
    if (!isOpen) return;
    return lockBodyScroll();
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];
  const threadMessages = messages.filter((m) => m.threadId === activeThread?.id);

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

  const handleMockAttach = (file: File | undefined) => {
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

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="گفتگوی داخلی"
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-drawer-rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-900 px-5 py-3.5 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold">گفتگوی سریع همکاران</h3>
              {activeThread && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    activeThread.type === 'group'
                      ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30'
                      : 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/30'
                  }`}
                >
                  {activeThread.type === 'group' ? (
                    <>
                      <Users className="h-2.5 w-2.5" />
                      <span>گروه</span>
                    </>
                  ) : (
                    <span>چت خصوصی (DM)</span>
                  )}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-300">
              {activeThread
                ? chatService.getThreadDisplayTitle(activeThread, currentUserId, employees)
                : 'پیام‌رسان داخلی گروه دارویی اوین'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Thread selector pills */}
        <div className="flex snap-x snap-mandatory gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50 px-3 py-2.5">
          {threads.map((thr) => {
            const active = thr.id === activeThread?.id;
            return (
              <button
                key={thr.id}
                type="button"
                onClick={() => {
                  setActiveThreadId(thr.id);
                  chatService.markThreadRead(thr.id);
                }}
                className={`inline-flex max-w-[170px] shrink-0 snap-start items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-sky-50'
                }`}
              >
                {thr.type === 'group' && <Users className="h-3 w-3 shrink-0" />}
                <span className="truncate">
                  {chatService.getThreadDisplayTitle(thr, currentUserId, employees)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-4">
          {threadMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
              هنوز پیامی ثبت نشده است. اولین پیام را ارسال کنید.
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isMe = msg.senderId === currentUserId;
              const sender = employees.find((e) => e.id === msg.senderId);
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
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
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                      isMe
                        ? 'rounded-bl-md bg-slate-900 text-white'
                        : 'rounded-br-md border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {!isMe && activeThread?.type === 'group' && (
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold text-blue-900">
                        <span>{sender?.fullName}</span>
                        {sender?.handle && (
                          <span
                            dir="ltr"
                            className="font-mono text-[9px] font-medium text-slate-400"
                          >
                            @{sender.handle}
                          </span>
                        )}
                      </div>
                    )}
                    <p>{msg.text}</p>
                    {msg.attachment && (
                      <div
                        title="دانلود پیوست پس از اتصال ذخیره‌سازی سرور (فاز ۲) فعال می‌شود."
                        className={`mt-2 flex flex-wrap items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] ${
                          isMe ? 'bg-white/10 text-sky-100' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate font-medium">{msg.attachment.fileName}</span>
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

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white p-3">
          {pendingAttachment && (
            <div className="mb-2 flex items-center justify-between rounded-xl bg-sky-50 px-3 py-1.5 text-xs text-blue-900">
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="h-3.5 w-3.5" />
                <span className="truncate">{pendingAttachment.fileName}</span>
                <span className="text-[10px] opacity-75">({pendingAttachment.sizeLabel})</span>
              </span>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                className="text-slate-500 hover:text-slate-900"
                aria-label="حذف پیوست"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {chatError && (
            <p className="mb-2 rounded-xl bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-800">
              {chatError}
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => handleMockAttach(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
              title="شبیه‌سازی دمو (فقط نام فایل ثبت می‌شود)"
              aria-label="شبیه‌سازی دمو (فقط نام فایل ثبت می‌شود)"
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
              className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white"
            />
            <button
              type="button"
              onClick={handleSend}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-blue-900"
              aria-label="ارسال پیام"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
