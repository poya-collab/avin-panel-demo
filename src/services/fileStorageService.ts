import type { StoredFile } from '../types';
import { formatTodayIso, generateId, toPersianDigits } from '../utils/persian';

const MAX_DATA_URL_BYTES = 500 * 1024; // 500 KB persisted cleanly in localStorage
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB client cap
const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'csv',
  'xlsx',
  'xls',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'mp4',
  'webm',
]);

// Runtime object URLs for large files (> 500 KB) — cleared on tab close.
// Phase 2 replaces this with authenticated S3 / object-storage signed URLs.
const runtimeObjectUrls = new Map<string, string>();

export function formatFileSizeFa(bytes: number): string {
  if (bytes < 1024) return `${toPersianDigits(Math.max(1, bytes))} B`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${toPersianDigits(kb)} KB`;
  return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(1))} MB`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('خطا در خواندن فایل انتخاب‌شده'));
    reader.readAsDataURL(file);
  });
}

export const fileStorageService = {
  async saveFile(file: File, category: StoredFile['category']): Promise<StoredFile> {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('حداکثر حجم مجاز فایل ۱۰ مگابایت است.');
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new Error(`فرمت «.${ext || 'نامشخص'}» مجاز نیست.`);
    }

    const id = generateId('file');
    let previewUrl: string | undefined;

    if (file.size <= MAX_DATA_URL_BYTES) {
      previewUrl = await readAsDataUrl(file);
    } else if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const objUrl = URL.createObjectURL(file);
      runtimeObjectUrls.set(id, objUrl);
      previewUrl = objUrl;
    }

    return {
      id,
      name: file.name,
      sizeBytes: file.size,
      sizeLabel: formatFileSizeFa(file.size),
      mimeType: file.type || `application/${ext}`,
      uploadDate: formatTodayIso(),
      previewUrl,
      category,
    };
  },

  async saveProfileImage(file: File): Promise<string> {
    if (!file.type.startsWith('image/')) {
      throw new Error('لطفاً فقط فایل تصویری (PNG / JPG / WebP) بارگذاری کنید.');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('حداکثر حجم تصویر پروفایل ۲ مگابایت است.');
    }
    const stored = await this.saveFile(file, 'profile');
    if (!stored.previewUrl) {
      throw new Error('امکان نمایش تصویر انتخاب‌شده وجود ندارد.');
    }
    return stored.previewUrl;
  },

  getSafeDownloadUrl(file: StoredFile): string | null {
    const url = runtimeObjectUrls.get(file.id) ?? file.previewUrl;
    if (!url) return null;
    if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('https://')) {
      return url;
    }
    return null;
  },

  downloadFile(file: StoredFile): boolean {
    const url = this.getSafeDownloadUrl(file);
    if (!url) return false;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  },
};
