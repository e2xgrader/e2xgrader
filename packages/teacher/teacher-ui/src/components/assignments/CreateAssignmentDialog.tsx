import { useId, useState, type SubmitEvent } from 'react';
import type { AssignmentCreate } from '@api/types';
import { Alert } from '@components/ui/Alert';
import { Button } from '@components/ui/Button';
import { Modal } from '@components/ui/Modal';
import {
  assignmentCollectionActionText,
  assignmentNamePattern,
  assignmentNameRule
} from '@domain/assignments';
import { fromDateTimeLocal } from '@/lib/dates';

const inputClasses =
  'w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (body: AssignmentCreate) => void;
  isCreating: boolean;
  /** A failed create, e.g. "An assignment 'week-03' exists already." */
  error?: string;
}

// The parent owns `open` and the mutation; the dialog owns its inputs
// (docs/dev/frontend.md §10).
export function CreateAssignmentDialog({ open, onClose, ...formProps }: Props) {
  const text = assignmentCollectionActionText.create;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={text.label}
      description={text.description}
      busy={formProps.isCreating}
    >
      <CreateForm onClose={onClose} {...formProps} />
    </Modal>
  );
}

// Its own component, so the inputs are empty again whenever the dialog opens
// (Modal unmounts its content when closed).
function CreateForm({
  onClose,
  onCreate,
  isCreating,
  error
}: Omit<Props, 'open'>) {
  const nameId = useId();
  const nameRuleId = useId();
  const duedateId = useId();
  const [name, setName] = useState('');
  const [duedate, setDuedate] = useState('');

  const nameValid = assignmentNamePattern.test(name);
  // Show the rule once something invalid has been typed, not on an empty field.
  const showNameRule = name !== '' && !nameValid;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!nameValid || isCreating) return;
    onCreate({ name, duedate: fromDateTimeLocal(duedate) });
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <Alert className="mb-4">{error}</Alert>}

      <label htmlFor={nameId} className="block text-sm font-semibold mb-2">
        Name
      </label>
      <input
        id={nameId}
        value={name}
        onChange={event => setName(event.target.value)}
        disabled={isCreating}
        autoComplete="off"
        autoFocus
        placeholder="week-03"
        aria-invalid={showNameRule}
        aria-describedby={nameRuleId}
        className={inputClasses}
      />
      <p
        id={nameRuleId}
        className={`text-xs mt-1 ${showNameRule ? 'text-red-600' : 'text-gray-500'}`}
      >
        {assignmentNameRule}
      </p>

      <label
        htmlFor={duedateId}
        className="block text-sm font-semibold mb-2 mt-4"
      >
        Due date <span className="font-normal text-gray-500">(optional)</span>
      </label>
      <input
        id={duedateId}
        type="datetime-local"
        value={duedate}
        onChange={event => setDuedate(event.target.value)}
        disabled={isCreating}
        className={inputClasses}
      />

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={isCreating}>
          Cancel
        </Button>
        <Button type="submit" disabled={!nameValid || isCreating}>
          {isCreating ? 'Creating…' : 'Create'}
        </Button>
      </div>
    </form>
  );
}
