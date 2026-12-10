import type { Assignment, AssignmentStatus } from '@api/types';
import { assignmentStatusLabels } from '@domain/assignments';
import { formatDuedate } from '@/lib/dates';

const statusClasses: Record<AssignmentStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  released: 'bg-green-100 text-green-800'
};

interface Props {
  assignments: Assignment[];
}

// A plain table until the layout settles (teacher-m4-assignments.md §3.3).
export function AssignmentTable({ assignments }: Props) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
          <th className="px-3 py-2.5 font-semibold">Name</th>
          <th className="px-3 py-2.5 font-semibold">Due date</th>
          <th className="px-3 py-2.5 font-semibold">Status</th>
          <th className="px-3 py-2.5 font-semibold text-right">Submissions</th>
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
          </tr>
        ))}
      </tbody>
    </table>
  );
}
