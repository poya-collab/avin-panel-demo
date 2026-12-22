import { useState } from 'react';
import { Bot, Briefcase, Send, ShieldAlert, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { AI_ASSISTANTS } from '../data/seed';
import type { AiAssistant, AiMessage } from '../types';
import { formatTimeNowFa, generateId } from '../utils/persian';

function buildSimulatedReply(assistant: AiAssistant, prompt: string): string {
  if (assistant.iconKey === 'sales') {
    return `پیشنهاد دستیار بازرگانی و فروش (نسخه دمو) برای «${prompt}»:\n• ابتدا هدف همکاری و ارزش افزوده سبد داروهای تولیدی/وارداتی گروه اوین را در ۲ خط بیان کنید.\n• آمار کلیدی پایداری تأمین و استانداردهای GDP را برجسته نمایید.\n• در پایان یک زمان مشخص برای جلسه بررسی قرارداد یا ارائه علمی پیشنهاد دهید.`;
  }
  if (assistant.iconKey === 'qa') {
    return `پیشنهاد دستیار رگولاتوری و QA (نسخه دمو) برای «${prompt}»:\n• سرفصل‌های استاندارد: هدف، دامنه کاربرد، تعاریف، مسئولیت‌ها، روش اجرایی گام‌به‌گام، سوابق و فرم‌ها، و تاریخچه بازنگری (Rev).\n• در هر بازنگری از Rev 01 به Rev 02، خلاصه تغییرات و تأییدیه مدیر QA الزامی است.\n• حتماً برای هر انحراف کیفی، پیوند به فرآیند CAPA را در نظر بگیرید.`;
  }
  return `پیشنهاد دستیار منابع انسانی (نسخه دمو) برای «${prompt}»:\n• هدف نقش، معیارهای ارزیابی ۹۰ روزه و دوره‌های الزامی بدو استخدام را شفاف مشخص کنید.\n• برای حفظ تجربه همکار، در پیام‌های داخلی لحنی گرم، حرفه‌ای و قدردان داشته باشید.\n• پیش از نهایی‌سازی شرح شغل، هماهنگی آن با مدیر واحد مربوطه توصیه می‌شود.`;
}

const TONE_ICON_STYLES = {
  navy: 'bg-slate-900 text-sky-200',
  sage: 'bg-emerald-700 text-emerald-50',
  amber: 'bg-amber-600 text-amber-50',
};

export function AiHubPage() {
  const [selectedId, setSelectedId] = useState(AI_ASSISTANTS[0].id);
  const [draft, setDraft] = useState('');
  const [histories, setHistories] = useState<Record<string, AiMessage[]>>({
    'ai-sales': [
      {
        id: 'ai-init-1',
        sender: 'assistant',
        text: 'سلام! من دستیار تخصصی بازرگانی و فروش گروه دارویی اوین هستم. چطور می‌توانم در گزارش‌نویسی یا مکاتبات تجاری کمکتان کنم؟',
        timestamp: 'امروز',
      },
    ],
    'ai-qa': [
      {
        id: 'ai-init-2',
        sender: 'assistant',
        text: 'سلام! من دستیار رگولاتوری و تضمین کیفیت (QA) هستم. برای تدوین پیش‌نویس SOP یا مرور چک‌لیست‌های GMP/GDP در خدمت شما هستم.',
        timestamp: 'امروز',
      },
    ],
    'ai-hr': [
      {
        id: 'ai-init-3',
        sender: 'assistant',
        text: 'سلام! من دستیار منابع انسانی و اداری هستم. در طراحی شرح شغل، سؤالات مصاحبه و برنامه آنبوردینگ می‌توانید روی من حساب کنید.',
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
      text: buildSimulatedReply(activeAssistant, clean),
      timestamp: now,
    };
    setHistories((prev) => ({
      ...prev,
      [activeAssistant.id]: [...(prev[activeAssistant.id] ?? []), userMsg, replyMsg],
    }));
    setDraft('');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Subtle Patient Confidentiality Notice */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
        <p className="leading-6">
          <strong>یادآوری محرمانگی داده‌ها:</strong> این دستیارها صرفاً برای کاربران احراز هویت‌شده
          داخل پورتال فعال هستند. لطفاً از بارگذاری یا درج اطلاعات هویتی و پزشکی حساس بیماران یا
          اسناد محرمانه تجاری خودداری نمایید.
        </p>
      </div>

      {/* Assistant Selector Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {AI_ASSISTANTS.map((assistant) => {
          const active = assistant.id === activeAssistant.id;
          return (
            <button
              key={assistant.id}
              type="button"
              onClick={() => setSelectedId(assistant.id)}
              className={`rounded-3xl border p-5 text-right transition ${
                active
                  ? 'border-blue-900 bg-white shadow-md ring-2 ring-blue-900/10'
                  : 'border-slate-200 bg-white/80 hover:border-sky-200 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-xs ${TONE_ICON_STYLES[assistant.tone]}`}
                >
                  {renderIcon(assistant.iconKey)}
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {assistant.department}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-extrabold text-slate-900">{assistant.name}</h3>
              <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-600">
                {assistant.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Interactive Chat Area */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex h-[460px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <Bot className="h-5 w-5 text-blue-900" />
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">{activeAssistant.name}</h4>
                <p className="text-[10px] text-slate-500">
                  پاسخ‌دهی شبیه‌سازی‌شده در فاز دموی فرانت‌اند
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
              <Sparkles className="h-3 w-3" />
              آماده گفتگو
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-6 whitespace-pre-line shadow-xs ${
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

          <div className="border-t border-slate-100 bg-white p-3.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sendPrompt(draft);
                }}
                placeholder={`پرسش خود را از ${activeAssistant.name} بپرسید...`}
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => sendPrompt(draft)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-blue-900"
              >
                <Send className="h-3.5 w-3.5" />
                <span>ارسال</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sample Prompts & Capabilities */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h4 className="text-xs font-extrabold text-slate-900">پیشنهادهای سریع شروع</h4>
            <div className="mt-3 space-y-2">
              {activeAssistant.samplePrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendPrompt(prompt)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-xs leading-5 text-slate-700 transition hover:border-blue-200 hover:bg-sky-50 hover:text-blue-900"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h4 className="text-xs font-extrabold text-slate-900">قابلیت‌های تخصصی</h4>
            <ul className="mt-3 space-y-2">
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
    </div>
  );
}
