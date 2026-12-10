import { useEffect, useId, type ReactNode } from 'react';
import { useBodyScrollLock } from '@hooks/ui/useBodyScrollLock';
import { Button } from './Button';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Buttons at the bottom, e.g. Cancel and Save. */
  footer?: ReactNode;
  /** A request is in flight: backdrop, Escape and Close do nothing. */
  busy?: boolean;
  /** `wide` for content like logs; forms keep the default. */
  size?: 'default' | 'wide';
  children?: ReactNode;
}

const sizeClasses = {
  default: 'max-w-lg',
  wide: 'max-w-3xl'
} satisfies Record<NonNullable<ModalProps['size']>, string>;

// Rendered only while open, so a dialog's own input state starts fresh each
// time it opens (frontend.md §10).
export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  busy = false,
  size = 'default',
  children
}: ModalProps) {
  const titleId = useId();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open || busy) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={busy ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bg-white rounded-2xl shadow-xl w-full ${sizeClasses[size]}`}
        onClick={event => event.stopPropagation()}
      >
        <div className="px-6 pt-6 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-xl font-semibold text-gray-900">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-gray-500">{description}</p>
            )}
          </div>
          <Button
            variant="secondary"
            size="compact"
            onClick={onClose}
            disabled={busy}
          >
            Close
          </Button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 pb-6 flex justify-end gap-3">{footer}</div>
        )}
      </div>
    </div>
  );
}
