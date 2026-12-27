import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  Briefcase,
  CheckCircle2,
  Database,
  FileText,
  KeyRound,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { AI_ASSISTANTS } from '../data/seed';
import { aiConfigService, AI_PROVIDER_DEFAULTS } from '../services/aiConfigService';
import type { AiAssistant, AiMessage, AiProvider, PortalDatabase, UserRole } from '../types';
import { formatIsoToJalaliDisplay } from '../utils/jalali';
import { canConfigureAiHub, type PermissionOverrides } from '../utils/permissions';
import { formatTimeNowFa, generateId, toPersianDigits } from '../utils/persian';
import { Badge } from '../components/ui/Badge';
import { FileUploadZone } from '../components/ui/FileUploadZone';

interface AiHubPageProps {
  db: PortalDatabase;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  onNotify: (msg: string) => void;
}

function buildAssistantReply(assistant: AiAssistant, prompt: string): string {
  if (assistant.iconKey === 'sales') {
    return `پیشنهاد دستیار بازرگانی و فروش برای «${prompt}»:\n• هدف همکاری و مزیت رقابتی سبد تولیدی/وارداتی گروه دارویی اوین را در دو سطر اول برجسته کنید.\n• پایداری تأمین، شبکه پخش و انطباق GDP را به عنوان شاخص اعتماد معرفی نمایید.\n• در پایان یک زمان پیشنهادی مشخص برای جلسه بررسی تجاری درج کنید.`;
  }
  if (assistant.iconKey === 'qa') {
    return `پیشنهاد دستیار رگولاتوری و تضمین کیفیت برای «${prompt}»:\n• ساختار استاندارد SOP: هدف، دامنه کاربرد، تعاریف، مسئولیت‌ها، روش اجرایی، فرم‌ها و تاریخچه بازنگری (Rev).\n• در ارتقا از Rev 01 به Rev 02، خلاصه تغییرات و تأییدیه مدیر QA الزامی است.\n• پیوند صریح به فرآیند CAPA برای هر انحراف کیفی درج شود.`;
  }
  return `پیشنهاد دستیار منابع انسانی و اداری برای «${prompt}»:\n• هدف موقعیت شغلی، شاخص‌های ۹۰ روزه و دوره‌های الزامی بدو استخدام را شفاف تعیین کنید.\n• لحن مکاتبات داخلی باید حرفه‌ای، شفاف و قدردان باشد.\n• پیش از انتشار شرح شغل، تأیید مدیر واحد مربوطه را دریافت نمایید.`;
}

const TONE_ICON_STYLES = {
  navy: 'bg-slate-900 text-sky-200',
  sage: 'bg-emerald-700 text-emerald-50',
  amber: 'bg-amber-600 text-amber-50',
};

export function AiHubPage({ db, activeRole, permissionOverrides, onNotify }: AiHubPageProps) {
  const canConfig = canConfigureAiHub(activeRole, permissionOverrides);
  const [hubTab, setHubTab] = useState<'assistants' | 'settings'>('assistants');
  const [selectedId, setSelectedId] = useState(AI_ASSISTANTS[0].id);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (hubTab === 'settings' && !canConfig) {
      setHubTab('assistants');
    }
  }, [hubTab, canConfig]);

  // API config state (stored strictly in sessionStorage)
  const initialConfig = aiConfigService.getConfig();
  const [provider, setProvider] = useState<AiProvider>(initialConfig.provider);
  const [endpointUrl, setEndpointUrl] = useState(initialConfig.endpointUrl);
  const [modelName, setModelName] = useState(initialConfig.modelName);
  const [apiKey, setApiKey] = useState(initialConfig.apiKey);
  const [lastTestedAt, setLastTestedAt] = useState(initialConfig.lastTestedAt);
  const [lastTestOk, setLastTestOk] = useState(initialConfig.lastTestOk);
  const [configMsg, setConfigMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [histories, setHistories] = useState<Record<string, AiMessage[]>>({
    'ai-sales': [
      {
        id: 'ai-init-1',
        sender: 'assistant',
        text: 'پاسخ شبیه‌سازی‌شده (پیش‌نمایش): من دستیار تخصصی بازرگانی و فروش گروه دارویی اوین هستم. چطور می‌توانم در گزارش‌نویسی یا مکاتبات تجاری کمکتان کنم؟',
        timestamp: 'امروز',
      },
    ],
    'ai-qa': [
      {
        id: 'ai-init-2',
        sender: 'assistant',
        text: 'پاسخ شبیه‌سازی‌شده (پیش‌نمایش): من دستیار رگولاتوری و تضمین کیفیت (QA) هستم. برای تدوین پیش‌نویس SOP یا مرور چک‌لیست‌های GMP/GDP در خدمت شما هستم.',
        timestamp: 'امروز',
      },
    ],
    'ai-hr': [
      {
        id: 'ai-init-3',
        sender: 'assistant',
        text: 'پاسخ شبیه‌سازی‌شده (پیش‌نمایش): من دستیار منابع انسانی و اداری هستم. در طراحی شرح شغل، سؤالات مصاحبه و برنامه آنبوردینگ می‌توانید روی من حساب کنید.',
        timestamp: 'امروز',
      },
    ],
  });

  const activeAssistant = AI_ASSISTANTS.find((a) => a.id === selectedId) ?? AI_ASSISTANTS[0];
  const messages = histories[activeAssistant.id] ?? [];

  const renderIcon = (iconKey: AiAssistant['iconKey']) => {
    if (iconKey === 'sales') return <Briefcase className="h-5 w-5" />;
    if (iconKey === 'qa') return <ShieldCheck className="h-5 w-5" />;
    return <Users className="h-5 w-5" />;
  };

  const sendPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const now = formatTimeNowFa();
    const userMsg: AiMessage = {
      id: generateId('aiu'),
      sender: 'user',
      text: clean,
      timestamp: now,
    };
    const replyMsg: AiMessage = {
      id: generateId('aib'),
      sender: 'assistant',
      text: buildAssistantReply(activeAssistant, clean),
      timestamp: now,
    };
    setHistories((prev) => ({
      ...prev,
      [activeAssistant.id]: [...(prev[activeAssistant.id] ?? []), userMsg, replyMsg],
    }));
    setDraft('');
  };

  const handleProviderChange = (next: AiProvider) => {
    setProvider(next);
    setEndpointUrl(AI_PROVIDER_DEFAULTS[next].endpoint);
    setModelName(AI_PROVIDER_DEFAULTS[next].model);
  };

  const handleSaveConfig = (e: FormEvent) => {
    e.preventDefault();
    try {
      const saved = aiConfigService.saveConfig(
        { provider, endpointUrl, modelName, apiKey },
        activeRole,
        permissionOverrides,
      );
      setLastTestedAt(saved.lastTestedAt);
      setLastTestOk(saved.lastTestOk);
      setConfigMsg({ type: 'ok', text: 'تنظیمات اتصال با موفقیت در نشست فعلی ذخیره شد.' });
    } catch (err) {
      setConfigMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'خطا در ذخیره‌سازی تنظیمات',
      });
    }
  };

  const handleTestConnection = () => {
    try {
      const tested = aiConfigService.testConnection(
        { provider, endpointUrl, modelName, apiKey },
        activeRole,
        permissionOverrides,
      );
      setLastTestedAt(tested.lastTestedAt);
      setLastTestOk(tested.lastTestOk);
      setConfigMsg({
        type: 'ok',
        text: `شبیه‌سازی دمو (اتصال واقعی در نسخه سرور): بررسی پیکربندی ${AI_PROVIDER_DEFAULTS[provider].label} انجام شد.`,
      });
    } catch (err) {
      setLastTestOk(false);
      setConfigMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'اتصال برقرار نشد.',
      });
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setHubTab('assistants')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              hubTab === 'assistants'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Bot className="h-4 w-4" />
            <span>دستیارهای تخصصی</span>
          </button>
          {canConfig && (
            <button
              type="button"
              onClick={() => setHubTab('settings')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                hubTab === 'settings'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings2 className="h-4 w-4" />
              <span>تنظیمات اتصال و پایگاه دانش</span>
            </button>
          )}
        </div>
      </div>

      {/* Confidentiality Reminder */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>یادآوری محرمانگی:</strong> از درج اطلاعات هویتی یا پرونده‌های حساس بیماران در
          پرسش‌ها خودداری نمایید.
        </p>
      </div>

      {hubTab === 'assistants' ? (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {AI_ASSISTANTS.map((assistant) => {
              const active = assistant.id === activeAssistant.id;
              const attachedDocs = db.knowledgeDocs.filter((d) =>
                d.enabledAssistantIds.includes(assistant.id),
              ).length;
              return (
                <button
                  key={assistant.id}
                  type="button"
                  onClick={() => setSelectedId(assistant.id)}
                  className={`rounded-2xl border p-4 text-right transition ${
                    active
                      ? 'border-blue-900 bg-white shadow-md ring-2 ring-blue-900/10'
                      : 'border-slate-200 bg-white/80 hover:border-sky-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-xs ${TONE_ICON_STYLES[assistant.tone]}`}
                    >
                      {renderIcon(assistant.iconKey)}
                    </div>
                    <Badge tone="slate">{toPersianDigits(attachedDocs)} سند فعال</Badge>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">{assistant.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">
                    {assistant.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="flex h-[450px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <Bot className="h-5 w-5 text-blue-900" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{activeAssistant.name}</h4>
                    <p className="text-[10px] text-slate-500">
                      موتور فعال: {AI_PROVIDER_DEFAULTS[provider].label} ({modelName})
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                  <Sparkles className="h-3 w-3" />
                  نمونه نمایشی
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-6 whitespace-pre-line shadow-xs ${
                        msg.sender === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-sky-50/50 text-slate-800'
                      }`}
                    >
                      <p>{msg.text}</p>
                      <div
                        className={`mt-1 text-[10px] tabular-nums ${
                          msg.sender === 'user' ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {msg.timestamp}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 bg-white p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') sendPrompt(draft);
                    }}
                    placeholder={`پرسش خود را از ${activeAssistant.name} بپرسید...`}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs outline-none focus:border-blue-900 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => sendPrompt(draft)}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-blue-900"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>ارسال</span>
                  </button>
                </div>
              </div>
            </div>

            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
                <h4 className="text-xs font-bold text-slate-900">پیشنهادهای شروع</h4>
                <div className="mt-2.5 space-y-2">
                  {activeAssistant.samplePrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendPrompt(prompt)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-right text-xs leading-5 text-slate-700 transition hover:border-blue-200 hover:bg-sky-50 hover:text-blue-900"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
                <h4 className="text-xs font-bold text-slate-900">قابلیت‌های تخصصی</h4>
                <ul className="mt-2.5 space-y-2">
                  {activeAssistant.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2 text-xs text-slate-600">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* API Provider Configuration */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-blue-900" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">تنظیمات اتصال API</h3>
                <p className="text-[11px] text-slate-500">
                  کلید API فقط در نشست مرورگر (sessionStorage) نگهداری می‌شود.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-3.5" noValidate>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ارائه‌دهنده مدل (Provider)
                </label>
                <select
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as AiProvider)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium"
                >
                  {(Object.keys(AI_PROVIDER_DEFAULTS) as AiProvider[]).map((p) => (
                    <option key={p} value={p}>
                      {AI_PROVIDER_DEFAULTS[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  آدرس Endpoint
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">نام مدل</label>
                <input
                  type="text"
                  dir="ltr"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  کلید API (مخفی)
                </label>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-••••••••••••••••••••"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs"
                />
                <p className="mt-1 text-[10px] text-slate-500">
                  در استقرار نهایی، کلیدها صرفاً در سمت سرور (Proxy) نگهداری و مصرف می‌شوند.
                </p>
              </div>

              {lastTestedAt && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${lastTestOk ? 'text-emerald-600' : 'text-red-600'}`}
                  />
                  <span className="text-slate-600">
                    آخرین بررسی (شبیه‌سازی دمو): {lastTestedAt} ({lastTestOk ? 'موفق' : 'ناموفق'}) —
                    اتصال واقعی در نسخه سرور
                  </span>
                </div>
              )}

              {configMsg && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    configMsg.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {configMsg.text}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
                >
                  ذخیره تنظیمات
                </button>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-blue-900 hover:bg-sky-50"
                >
                  تست اتصال (شبیه‌سازی دمو)
                </button>
              </div>
            </form>
          </section>

          {/* Knowledge Base / RAG Documents */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
            <div className="mb-4 flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-700" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  پایگاه دانش و آموزش اسناد (RAG)
                </h3>
                <p className="text-[11px] text-slate-500">
                  بارگذاری SOPها، PDF و TXT و فعال‌سازی مجزا برای هر دستیار
                </p>
              </div>
            </div>

            <FileUploadZone
              label="افزودن سند به پایگاه دانش"
              accept=".pdf,.doc,.docx,.txt"
              category="knowledge"
              compact
              files={[]}
              onAddFile={(file) => {
                aiConfigService.addKnowledgeDoc(
                  file,
                  [AI_ASSISTANTS[0].id],
                  activeRole,
                  permissionOverrides,
                );
                onNotify(`سند «${file.name}» در صف پردازش پایگاه دانش قرار گرفت.`);
              }}
            />

            <div className="mt-4 space-y-2.5">
              {db.knowledgeDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-blue-900" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {doc.fileName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {doc.fileType} • {doc.sizeLabel} •{' '}
                          {formatIsoToJalaliDisplay(doc.uploadDate)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge tone={doc.status === 'آماده' ? 'sage' : 'amber'}>{doc.status}</Badge>
                      <button
                        type="button"
                        onClick={() =>
                          aiConfigService.deleteKnowledgeDoc(
                            doc.id,
                            activeRole,
                            permissionOverrides,
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                        aria-label="حذف سند"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2.5">
                    {AI_ASSISTANTS.map((a) => {
                      const on = doc.enabledAssistantIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            aiConfigService.toggleDocAssistant(
                              doc.id,
                              a.id,
                              activeRole,
                              permissionOverrides,
                            )
                          }
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                            on
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {a.department.split('،')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
