import { Alert } from '@components/ui/Alert';
import { useAssignments } from '@hooks/assignments';
import { useSessionExpired } from '@hooks/ui/useSessionExpired';
import { getErrorMessage } from '@/lib/errorMessage';
import { AssignmentTable } from './AssignmentTable';

// The start page for now (docs/design/teacher-m4-assignments.md §1): the
// layout is provisional until it has been tried with users.
export function AssignmentsPage() {
  return (
    <div>
      <header className="bg-white border-b border-gray-200 px-10 py-8">
        <h1 className="text-3xl font-bold text-gray-900 m-0">Assignments</h1>
        <p className="mt-1 text-gray-500">
          Write an assignment's notebooks in JupyterLab, in{' '}
          <span className="font-mono text-sm">source/&lt;name&gt;/</span>.
        </p>
      </header>

      <div className="px-10 py-8 max-w-5xl">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <AssignmentList />
        </div>
      </div>
    </div>
  );
}

function AssignmentList() {
  const { data, error, isPending } = useAssignments();
  const sessionExpired = useSessionExpired();

  if (isPending) return <p className="text-gray-500">Loading…</p>;
  if (error) {
    // The top bar already says so and offers to log in again.
    if (sessionExpired) return null;
    return (
      <Alert title="Could not load the assignments">
        {getErrorMessage(error)}
      </Alert>
    );
  }
  if (data.assignments.length === 0) {
    return <p className="text-sm text-gray-500">No assignments yet.</p>;
  }
  return <AssignmentTable assignments={data.assignments} />;
}
