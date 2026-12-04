import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Track active modals globally so nested modals never corrupt body overflow or Escape handling
const activeModalStack: symbol[] = [];
let savedBodyOverflow = '';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerExtra?: React.ReactNode;
  headerIcon?: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  bodyClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-4xl',
};

/**
 * Centered portal modal immune to parent `space-y-*`, `overflow-hidden`, or CSS transform stacking bugs.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  headerExtra,
  headerIcon,
  footer,
  size = 'lg',
  children,
  bodyClassName = 'p-5 space-y-5',
}) => {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const modalId = Symbol('modal');
    if (activeModalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalStack.push(modalId);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeModalStack[activeModalStack.length - 1] === modalId) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      const idx = activeModalStack.indexOf(modalId);
      if (idx !== -1) activeModalStack.splice(idx, 1);
      if (activeModalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full ${SIZE_CLASSES[size]} max-h-[90dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden text-left animate-slide-up`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || headerExtra) && (
          <div className="px-5 py-4 border-b border-slate-200/80 bg-slate-50/70 flex items-start justify-between gap-3 flex-shrink-0">
            <div className="flex items-start gap-3 min-w-0">
              {headerIcon && <div className="flex-shrink-0 mt-0.5">{headerIcon}</div>}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {title && (
                    <h3 className="text-base font-bold text-slate-900 leading-snug break-words">
                      {title}
                    </h3>
                  )}
                  {headerExtra}
                </div>
                {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 -mr-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors flex-shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className={`overflow-y-auto overscroll-contain flex-1 min-h-0 ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/80 flex items-center justify-end gap-2.5 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
