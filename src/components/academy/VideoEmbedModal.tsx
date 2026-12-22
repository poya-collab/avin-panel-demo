import { ExternalLink, PlayCircle } from 'lucide-react';
import { resolveVideoEmbed } from '../../utils/videoEmbed';
import { Modal } from '../ui/Modal';

interface VideoEmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  url?: string;
}

export function VideoEmbedModal({ isOpen, onClose, title, url }: VideoEmbedModalProps) {
  const descriptor = resolveVideoEmbed(url);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={
        descriptor.kind !== 'invalid'
          ? `پخش داخلی از منبع: ${descriptor.providerLabel}`
          : 'محتوای ویدیویی'
      }
      maxWidthClass="max-w-3xl"
    >
      {descriptor.kind === 'iframe' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
          <div className="relative aspect-video w-full">
            <iframe
              src={descriptor.src}
              title={title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation"
            />
          </div>
        </div>
      )}

      {descriptor.kind === 'video' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
          <video controls className="aspect-video w-full bg-black">
            <source src={descriptor.src} />
            مرورگر شما از پخش مستقیم این ویدیو پشتیبانی نمی‌کند.
          </video>
        </div>
      )}

      {descriptor.kind === 'external' && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
          <PlayCircle className="mb-3 h-10 w-10 text-blue-900" />
          <h4 className="text-sm font-bold text-slate-900">منبع آموزشی خارجی</h4>
          <p className="mt-1 max-w-md text-xs leading-6 text-slate-600">
            این منبع از سرویس <strong>{descriptor.providerLabel}</strong> بارگذاری می‌شود و امکان
            پخش مستقیم در قاب داخلی ندارد.
          </p>
          <a
            href={descriptor.href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900"
          >
            <ExternalLink className="h-4 w-4" />
            <span>باز کردن منبع</span>
          </a>
        </div>
      )}

      {descriptor.kind === 'invalid' && (
        <p className="rounded-2xl bg-amber-50 px-4 py-6 text-center text-xs font-medium text-amber-800">
          لینک ویدیوی ثبت‌شده معتبر نیست. لینک باید با https:// (آپارات، یوتیوب یا فایل MP4) شروع
          شود.
        </p>
      )}
    </Modal>
  );
}
