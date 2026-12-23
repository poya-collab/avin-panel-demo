import { useRef, useState } from 'react';
import { Download, FileText, Trash2, UploadCloud } from 'lucide-react';
import type { StoredFile } from '../../types';
import { fileStorageService } from '../../services/fileStorageService';

interface FileUploadZoneProps {
  label: string;
  accept?: string;
  category: StoredFile['category'];
  files: StoredFile[];
  onAddFile: (file: StoredFile) => void;
  onRemoveFile?: (fileId: string) => void;
  compact?: boolean;
}

export function FileUploadZone({
  label,
  accept = '.pdf,.doc,.docx,.txt,.xlsx,.xls,.png,.jpg,.jpeg',
  category,
  files,
  onAddFile,
  onRemoveFile,
  compact = false,
}: FileUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    try {
      const stored = await fileStorageService.saveFile(file, category);
      setError('');
      onAddFile(stored);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری فایل');
    }
  };

  return (
    <div className="space-y-2.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${
          compact ? 'px-4 py-4' : 'px-5 py-6'
        } ${
          dragging
            ? 'border-blue-700 bg-sky-50'
            : 'border-slate-200 bg-slate-50/70 hover:border-sky-300 hover:bg-sky-50/40'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <UploadCloud className="mb-1.5 h-6 w-6 text-blue-900" />
        <span className="text-xs font-bold text-slate-800">{label}</span>
        <span className="mt-0.5 text-[10px] text-slate-500">
          فایل را اینجا رها کنید یا کلیک نمایید (حداکثر ۱۰ مگابایت)
        </span>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-1.5 text-[11px] font-medium text-red-700">
          {error}
        </p>
      )}

      {files.length > 0 && (
        <div className="space-y-1.5">
          {files.map((file) => {
            const downloadable = Boolean(fileStorageService.getSafeDownloadUrl(file));
            return (
              <div
                key={file.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-blue-900" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">{file.name}</div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {file.sizeLabel} • {file.uploadDate}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {downloadable ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileStorageService.downloadFile(file);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-sky-50 hover:text-blue-900"
                      title="دانلود / پیش‌نمایش"
                      aria-label="دانلود فایل"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                      فایل نمونه
                    </span>
                  )}
                  {onRemoveFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFile(file.id);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                      aria-label="حذف فایل"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
