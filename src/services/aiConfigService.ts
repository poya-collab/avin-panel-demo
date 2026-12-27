import type { AiProviderConfig, KnowledgeDocument, StoredFile, UserRole } from '../types';
import { canConfigureAiHub, type PermissionOverrides } from '../utils/permissions';
import { formatTodayIso, formatTimeNowFa, generateId } from '../utils/persian';
import { aiConfigSchema, type AiConfigInput } from '../utils/schemas';
import { dataStore } from './dataStore';

const AI_SESSION_KEY = 'avin_pharma_ai_config_v1';

const DEFAULT_CONFIG: AiProviderConfig = {
  provider: 'openai',
  endpointUrl: 'https://api.openai.com/v1/chat/completions',
  modelName: 'gpt-4o-mini',
  apiKey: '',
};

export const AI_PROVIDER_DEFAULTS: Record<
  AiProviderConfig['provider'],
  { label: string; endpoint: string; model: string }
> = {
  openai: {
    label: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
  gemini: {
    label: 'Google Gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
    model: 'gemini-2.0-flash',
  },
  anthropic: {
    label: 'Anthropic Claude',
    endpoint: 'https://api.anthropic.com/v1/messages',
    model: 'claude-3-5-sonnet-latest',
  },
  local: {
    label: 'سرور اختصاصی / Local LLM',
    endpoint: 'http://localhost:11434/v1/chat/completions',
    model: 'llama3.1',
  },
};

export const aiConfigService = {
  getConfig(): AiProviderConfig {
    try {
      const raw = window.sessionStorage.getItem(AI_SESSION_KEY);
      if (!raw) return DEFAULT_CONFIG;
      return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<AiProviderConfig>) };
    } catch {
      return DEFAULT_CONFIG;
    }
  },

  saveConfig(
    input: AiConfigInput,
    actorRole: UserRole,
    overrides?: PermissionOverrides,
  ): AiProviderConfig {
    if (!canConfigureAiHub(actorRole, overrides)) {
      throw new Error('فقط مدیر سیستم مجاز به تغییر تنظیمات اتصال هوش مصنوعی است.');
    }
    const parsed = aiConfigSchema.parse(input);
    const next: AiProviderConfig = {
      ...this.getConfig(),
      ...parsed,
    };
    try {
      window.sessionStorage.setItem(AI_SESSION_KEY, JSON.stringify(next));
    } catch {
      // Ignore sessionStorage restrictions
    }
    return next;
  },

  /** Simulated demo connection check (real LLM API connectivity runs via server proxy in Phase 2). */
  testConnection(
    input: AiConfigInput,
    actorRole: UserRole,
    overrides?: PermissionOverrides,
  ): AiProviderConfig {
    const saved = this.saveConfig(input, actorRole, overrides);
    const ok =
      saved.provider === 'local'
        ? saved.endpointUrl.startsWith('http://localhost') ||
          saved.endpointUrl.startsWith('https://')
        : saved.apiKey.trim().length >= 8;
    const tested: AiProviderConfig = {
      ...saved,
      lastTestedAt: formatTimeNowFa(),
      lastTestOk: ok,
    };
    try {
      window.sessionStorage.setItem(AI_SESSION_KEY, JSON.stringify(tested));
    } catch {
      // Ignore sessionStorage restrictions
    }
    if (!ok) {
      throw new Error(
        'شبیه‌سازی دمو (اتصال واقعی در نسخه سرور): برای بررسی فرمت تنظیمات، کلید API حداقل ۸ کاراکتر وارد کنید.',
      );
    }
    return tested;
  },

  addKnowledgeDoc(
    file: StoredFile,
    assistantIds: string[],
    actorRole: UserRole,
    overrides?: PermissionOverrides,
  ): KnowledgeDocument {
    if (!canConfigureAiHub(actorRole, overrides)) {
      throw new Error('فقط مدیر سیستم مجاز به بارگذاری اسناد پایگاه دانش است.');
    }
    const docId = generateId('kb');
    const doc: KnowledgeDocument = {
      id: docId,
      fileName: file.name,
      sizeLabel: file.sizeLabel,
      fileType: file.name.split('.').pop()?.toUpperCase() || 'DOC',
      uploadDate: formatTodayIso(),
      status: 'در حال پردازش',
      enabledAssistantIds: assistantIds,
      previewUrl: file.previewUrl,
    };
    dataStore.update((db) => ({
      ...db,
      knowledgeDocs: [doc, ...db.knowledgeDocs],
    }));

    // Transition smoothly to ready status
    setTimeout(() => {
      dataStore.update((db) => ({
        ...db,
        knowledgeDocs: db.knowledgeDocs.map((d) =>
          d.id === docId ? { ...d, status: 'آماده' } : d,
        ),
      }));
    }, 1200);

    return doc;
  },

  toggleDocAssistant(
    docId: string,
    assistantId: string,
    actorRole: UserRole,
    overrides?: PermissionOverrides,
  ): void {
    if (!canConfigureAiHub(actorRole, overrides)) return;
    dataStore.update((db) => ({
      ...db,
      knowledgeDocs: db.knowledgeDocs.map((d) => {
        if (d.id !== docId) return d;
        const exists = d.enabledAssistantIds.includes(assistantId);
        return {
          ...d,
          enabledAssistantIds: exists
            ? d.enabledAssistantIds.filter((id) => id !== assistantId)
            : [...d.enabledAssistantIds, assistantId],
        };
      }),
    }));
  },

  deleteKnowledgeDoc(docId: string, actorRole: UserRole, overrides?: PermissionOverrides): void {
    if (!canConfigureAiHub(actorRole, overrides)) return;
    dataStore.update((db) => ({
      ...db,
      knowledgeDocs: db.knowledgeDocs.filter((d) => d.id !== docId),
    }));
  },
};
