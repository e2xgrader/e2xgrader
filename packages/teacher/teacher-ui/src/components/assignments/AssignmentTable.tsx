import type { Assignment, AssignmentStatus } from '@api/types';
import { Button } from '@components/ui/Button';
import {
  assignmentActionText,
  assignmentDeleteRule,
  assignmentStatusLabels
} from '@domain/assignments';
import { formatDuedate } from '@/lib/dates';

const statusClasses: Record<AssignmentStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  released: 'bg-green-100 text-green-800'
};

interface Props {
  assignments: Assignment[];
  /** The course can be changed (context's course.writable). */
  writable: boolean;
  onEditDuedate: (assignment: Assignment) => void;
  onDelete: (assignment: Assignment) => void;
}

// A plain table until the layout settles (teacher-m4-assignments.md §3.3).
// In a writable course every row has the same buttons, so they never move;
// Delete is disabled where the server's actions forbid it, with the rule as
// its tooltip (§1). A read-only course shows none: the top bar says why.
export function AssignmentTable({
  assignments,
  writable,
  onEditDuedate,
  onDelete
}: Props) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
          <th className="px-3 py-2.5 font-semibold">Name</th>
          <th className="px-3 py-2.5 font-semibold">Due date</th>
          <th className="px-3 py-2.5 font-semibold">Status</th>
          <th className="px-3 py-2.5 font-semibold text-right">Submissions</th>
          <th className="px-3 py-2.5">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {assignments.map(assignment => (
          <tr key={assignment.name} className="hover:bg-gray-50">
            <td className="border-t border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-900">
              {assignment.name}
            </td>
            <td className="border-t border-gray-200 px-3 py-2.5 text-sm text-gray-700">
              {formatDuedate(assignment.duedate)}
            </td>
            <td className="border-t border-gray-200 px-3 py-2.5 text-sm">
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${statusClasses[assignment.status]}`}
              >
                {assignmentStatusLabels[assignment.status]}
              </span>
            </td>
            <td className="border-t border-gray-200 px-3 py-2.5 text-sm text-right text-gray-700">
              {assignment.num_submissions}
            </td>
            <td className="border-t border-gray-200 px-3 py-2.5 text-right whitespace-nowrap">
              {assignment.actions.update && (
                <Button
                  variant="secondary"
                  size="compact"
                  title={assignmentActionText.update.description}
                  onClick={() => onEditDuedate(assignment)}
                >
                  {assignmentActionText.update.label}
                </Button>
              )}
              {writable && (
                <Button
                  variant="danger"
                  size="compact"
                  className="ml-2"
                  disabled={!assignment.actions.delete}
                  title={
                    assignment.actions.delete
                      ? assignmentActionText.delete.description
                      : assignmentDeleteRule
                  }
                  onClick={() => onDelete(assignment)}
                >
                  {assignmentActionText.delete.label}
                </Button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
