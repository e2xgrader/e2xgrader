import type { Assignment } from '@api/types';
import { ConfirmDialog } from '@components/ui/ConfirmDialog';
import { assignmentActionText } from '@domain/assignments';
import { useDeleteAssignment } from '@hooks/assignments';
import { getErrorMessage } from '@/lib/errorMessage';

interface Props {
  /** The assignment to delete; null while the dialog is closed. */
  assignment: Assignment | null;
  onClose: () => void;
}

export function DeleteAssignmentDialog({ assignment, onClose }: Props) {
  if (assignment === null) return null;
  return <DeleteAssignment assignment={assignment} onClose={onClose} />;
}

// Mounted only while open, like EditDuedateDialog: the mutation is bound to
// this assignment's name, and its error starts fresh.
function DeleteAssignment({
  assignment,
  onClose
}: {
  assignment: Assignment;
  onClose: () => void;
}) {
  const remove = useDeleteAssignment(assignment.name);
  const text = assignmentActionText.delete;

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
      title={`${text.label}: ${assignment.name}`}
      confirmLabel={text.label}
      confirmingLabel="Deleting…"
      variant="destructive"
      requireConfirmationText={assignment.name}
      isConfirming={remove.isPending}
      error={remove.error ? getErrorMessage(remove.error) : undefined}
    >
      <p>{text.description}</p>
      <p className="mt-2 font-semibold">This cannot be undone.</p>
    </ConfirmDialog>
  );
}
