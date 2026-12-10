import { useId, useState, type SubmitEvent } from 'react';
import type { Assignment } from '@api/types';
import { Alert } from '@components/ui/Alert';
import { Button } from '@components/ui/Button';
import { Modal } from '@components/ui/Modal';
import { assignmentActionText } from '@domain/assignments';
import { useUpdateAssignmentDuedate } from '@hooks/assignments';
import { fromDateTimeLocal, toDateTimeLocal } from '@/lib/dates';
import { getErrorMessage } from '@/lib/errorMessage';

interface Props {
  /** The assignment being edited; null while the dialog is closed. */
  assignment: Assignment | null;
  onClose: () => void;
}

export function EditDuedateDialog({ assignment, onClose }: Props) {
  if (assignment === null) return null;
  return <EditDuedate assignment={assignment} onClose={onClose} />;
}

// Mounted only while editing: the mutation is bound to this assignment's name
// (docs/dev/frontend.md §6.3), and its error and the input start fresh every
// time the dialog opens.
function EditDuedate({
  assignment,
  onClose
}: {
  assignment: Assignment;
  onClose: () => void;
}) {
  const inputId = useId();
  const update = useUpdateAssignmentDuedate(assignment.name);
  const initial = toDateTimeLocal(assignment.duedate);
  const [value, setValue] = useState(initial);
  const text = assignmentActionText.update;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (value === initial || update.isPending) return;
    update.mutate(
      { duedate: fromDateTimeLocal(value) },
      { onSuccess: onClose }
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${text.label}: ${assignment.name}`}
      description={text.description}
      busy={update.isPending}
    >
      <form onSubmit={handleSubmit}>
        {update.error && (
          <Alert className="mb-4">{getErrorMessage(update.error)}</Alert>
        )}

        <label htmlFor={inputId} className="block text-sm font-semibold mb-2">
          Due date
        </label>
        <div className="flex gap-3">
          <input
            id={inputId}
            type="datetime-local"
            value={value}
            onChange={event => setValue(event.target.value)}
            disabled={update.isPending}
            autoFocus
            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
          <Button
            variant="secondary"
            onClick={() => setValue('')}
            disabled={value === '' || update.isPending}
          >
            Clear
          </Button>
        </div>
        <p className="text-xs mt-1 text-gray-500">
          In your time zone. Empty means no due date.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={update.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={value === initial || update.isPending}
          >
            {update.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
