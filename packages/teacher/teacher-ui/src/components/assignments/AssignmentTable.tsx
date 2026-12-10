import type { Assignment, AssignmentStatus } from '@api/types';
import { Button } from '@components/ui/Button';
import {
  assignmentActionText,
  assignmentStatusLabels
} from '@domain/assignments';
import { formatDuedate } from '@/lib/dates';

const statusClasses: Record<AssignmentStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  released: 'bg-green-100 text-green-800'
};

interface Props {
  assignments: Assignment[];
  onEditDuedate: (assignment: Assignment) => void;
}

// A plain table until the layout settles (teacher-m4-assignments.md §3.3).
// Row actions appear only where the server's actions allow them.
export function AssignmentTable({ assignments, onEditDuedate }: Props) {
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
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
