import React, { useEffect } from 'react';
import { X } from 'lucide-react';

type ModalSize = 'sm' | 'md' | 'lg';

const sizeClasses: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
};

interface ModalProps {
  open: boolean;
  title?: string;
  size?: ModalSize;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({ open, title, size = 'md', onClose, children, footer }) => {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
      <button
        type="button"
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        aria-label="Fechar modal"
        onClick={onClose}
      />
      <div
        className={`relative w-full ${sizeClasses[size]} max-h-[90vh] flex flex-col bg-[#0f1729] border border-slate-700/50 rounded-xl shadow-2xl shadow-black/40`}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Modal'}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-700/40 shrink-0">
          <div className="min-w-0">
            {title ? <h2 className="text-sm font-bold text-white truncate">{title}</h2> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 transition-colors"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-5 overflow-y-auto">{children}</div>

        {footer ? (
          <div className="px-5 py-4 border-t border-slate-700/40 bg-slate-900/60 shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
      </div>
    </div>
  );
};

export default Modal;

