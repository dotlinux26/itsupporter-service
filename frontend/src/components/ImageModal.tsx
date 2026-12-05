import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X, ZoomIn, Download } from 'lucide-react';

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title?: string;
  caption?: string;
}

export function ImageModal({ isOpen, onClose, imageUrl, title, caption }: ImageModalProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-md animate-in fade-in duration-200 sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || t('common.zoomImage')}
        className="relative flex max-h-[94vh] w-full max-w-5xl flex-col items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="mb-3 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white shadow-xl">
          <div className="truncate pr-2">
            {title && <h3 className="text-base sm:text-lg font-bold truncate">{title}</h3>}
            {caption && <p className="truncate text-xs text-slate-200 sm:text-sm">{caption}</p>}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="rounded-full border border-slate-600 bg-slate-800 p-2 text-white transition-colors hover:bg-slate-700"
              title={t('common.downloadOriginal')}
              aria-label={t('common.downloadOriginal')}
            >
              <Download className="w-5 h-5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-600 bg-slate-800 p-2 text-white transition-colors hover:border-red-400 hover:bg-red-600"
              title={t('common.closeEsc')}
              aria-label={t('common.closeEsc')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Image Box */}
        <div className="relative bg-white rounded-2xl p-3 sm:p-4 shadow-2xl overflow-hidden max-h-[75vh] flex items-center justify-center border border-white/20">
          <img
            src={imageUrl}
            alt={title || t('common.zoomImage')}
            loading="eager"
            className="max-h-[70vh] max-w-full w-auto object-contain rounded-xl select-none"
          />
        </div>

        <p className="mt-3 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-center text-xs text-slate-100">
          {t('common.pressEscToClose')}
        </p>
      </div>
    </div>,
    document.body,
  );
}

interface ZoomableImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  title?: string;
  caption?: string;
  onModalOpenChange?: (isOpen: boolean) => void;
}

export function ZoomableImage({
  src,
  alt,
  className = '',
  containerClassName = '',
  title,
  caption,
  onModalOpenChange,
}: ZoomableImageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const openModal = () => {
    setOpen(true);
    onModalOpenChange?.(true);
  };
  const closeModal = () => {
    setOpen(false);
    onModalOpenChange?.(false);
  };

  return (
    <>
      <div
        className={`relative group cursor-zoom-in inline-block ${containerClassName}`}
        onClick={openModal}
      >
        <img src={src} alt={alt} className={className} loading="lazy" decoding="async" />
        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center text-white font-semibold text-xs gap-1 pointer-events-none">
          <ZoomIn className="w-4 h-4" />
          <span>{t('common.zoomIn')}</span>
        </div>
      </div>

      <ImageModal
        isOpen={open}
        onClose={closeModal}
        imageUrl={src}
        title={title || alt}
        caption={caption}
      />
    </>
  );
}
