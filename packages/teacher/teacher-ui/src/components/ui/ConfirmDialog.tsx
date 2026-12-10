import { useId, useState, type ReactNode, type SubmitEvent } from 'react';
import { Alert } from './Alert';
import { Button } from './Button';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  /** Shown while confirming, e.g. "Deleting…". */
  confirmingLabel?: string;
  variant?: 'default' | 'destructive';
  /** The user must type this exactly (e.g. the name) before confirming. */
  requireConfirmationText?: string;
  isConfirming?: boolean;
  /** A failed request, shown above the message. */
  error?: string;
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  isConfirming = false,
  ...formProps
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} busy={isConfirming}>
      <ConfirmForm
        onClose={onClose}
        isConfirming={isConfirming}
        {...formProps}
      />
    </Modal>
  );
}

// Its own component, so the typed text is reset whenever the dialog closes
// (Modal unmounts its content).
function ConfirmForm({
  onClose,
  onConfirm,
  children,
  confirmLabel,
  confirmingLabel,
  variant = 'default',
  requireConfirmationText,
  isConfirming,
  error
}: Omit<ConfirmDialogProps, 'open' | 'title'>) {
  const inputId = useId();
  const [typed, setTyped] = useState('');
  const confirmed =
    requireConfirmationText === undefined || typed === requireConfirmationText;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirmed && !isConfirming) onConfirm();
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <Alert className="mb-4">{error}</Alert>}
      {children && <div className="text-sm text-gray-700">{children}</div>}

      {requireConfirmationText !== undefined && (
        <div className="mt-4">
          <label htmlFor={inputId} className="block text-sm font-semibold mb-2">
            Type <span className="font-mono">{requireConfirmationText}</span> to
            confirm
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={event => setTyped(event.target.value)}
            disabled={isConfirming}
            autoComplete="off"
            autoFocus
            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      )}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={isConfirming}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant={variant === 'destructive' ? 'danger' : 'primary'}
          disabled={!confirmed || isConfirming}
        >
          {isConfirming ? (confirmingLabel ?? confirmLabel) : confirmLabel}
        </Button>
      </div>
    </form>
  );
}
