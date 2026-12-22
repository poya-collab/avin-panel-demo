import { useState, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';

interface TagInputProps {
  label?: string;
  tags: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  chipClassName?: string;
  addButtonLabel?: string;
}

export function TagInput({
  label,
  tags,
  onChange,
  placeholder = 'تایپ کنید و Enter بزنید...',
  chipClassName = 'bg-sky-50 text-blue-900 border-sky-200',
  addButtonLabel = 'افزودن تگ',
}: TagInputProps) {
  const [draft, setDraft] = useState('');

  const addTag = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...tags, cleaned]);
    setDraft('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag();
    }
  };

  const removeTag = (target: string) => {
    onChange(tags.filter((t) => t !== target));
  };

  return (
    <div className="space-y-2">
      {label && <label className="block text-xs font-semibold text-slate-700">{label}</label>}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none transition focus:border-blue-900 focus:bg-white"
        />
        <button
          type="button"
          onClick={addTag}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-blue-900"
          aria-label={addButtonLabel}
          title={addButtonLabel}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${chipClassName}`}
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="rounded p-0.5 opacity-70 transition hover:bg-slate-900/10 hover:opacity-100"
                aria-label={`حذف ${tag}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
