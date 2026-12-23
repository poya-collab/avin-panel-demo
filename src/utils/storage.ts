type StorageErrorListener = (message: string) => void;

const errorListeners = new Set<StorageErrorListener>();

export function onStorageError(listener: StorageErrorListener): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

function notifyStorageError(message: string): void {
  errorListeners.forEach((listener) => listener(message));
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    notifyStorageError(
      'فضای ذخیره‌سازی مرورگر پر شده یا در دسترس نیست؛ لطفاً فایل‌های حجیم را حذف کنید.',
    );
    return false;
  }
}

export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore gracefully
  }
}
