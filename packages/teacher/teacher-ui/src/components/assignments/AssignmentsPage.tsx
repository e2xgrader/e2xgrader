import { useState } from 'react';
import type { Assignment, AssignmentCreate, JobSummary } from '@api/types';
import { Alert } from '@components/ui/Alert';
import { Button } from '@components/ui/Button';
import { assignmentCollectionActionText } from '@domain/assignments';
import {
  useAssignments,
  useCreateAssignment,
  useGenerateAssignment
} from '@hooks/assignments';
import { useCourseContext } from '@hooks/context';
import { useJobs } from '@hooks/jobs';
import { useSessionExpired } from '@hooks/ui/useSessionExpired';
import { getErrorMessage } from '@/lib/errorMessage';
import { AssignmentTable } from './AssignmentTable';
import { CreateAssignmentDialog } from './CreateAssignmentDialog';
import { DeleteAssignmentDialog } from './DeleteAssignmentDialog';
import { EditDuedateDialog } from './EditDuedateDialog';
import { JobLogDialog } from './JobLogDialog';

// The start page for now (docs/design/teacher-m4-assignments.md §1): the
// layout is provisional until it has been tried with users.
export function AssignmentsPage() {
  const { data } = useAssignments();
  const create = useCreateAssignment();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState<Assignment | null>(null);
  const [showingLog, setShowingLog] = useState<JobSummary | null>(null);
  const createText = assignmentCollectionActionText.create;

  const openCreate = () => {
    create.reset(); // no error left over from the last attempt
    setCreating(true);
  };
  const handleCreate = (body: AssignmentCreate) =>
    create.mutate(body, { onSuccess: () => setCreating(false) });

  return (
    <div>
      <header className="bg-white border-b border-gray-200 px-10 py-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 m-0">Assignments</h1>
          <p className="mt-1 text-gray-500">
            Write an assignment's notebooks in JupyterLab, in{' '}
            <span className="font-mono text-sm">source/&lt;name&gt;/</span>.
          </p>
        </div>
        {data?.actions.create && (
          <Button onClick={openCreate} title={createText.description}>
            {createText.label}
          </Button>
        )}
      </header>

      <CreateAssignmentDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={handleCreate}
        isCreating={create.isPending}
        error={create.error ? getErrorMessage(create.error) : undefined}
      />

      <div className="px-10 py-8 max-w-5xl">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <AssignmentList
            onShowLog={setShowingLog}
            onEditDuedate={setEditing}
            onDelete={setDeleting}
          />
        </div>
      </div>

      <EditDuedateDialog
        assignment={editing}
        onClose={() => setEditing(null)}
      />
      <DeleteAssignmentDialog
        assignment={deleting}
        onClose={() => setDeleting(null)}
      />
      <JobLogDialog job={showingLog} onClose={() => setShowingLog(null)} />
    </div>
  );
}

function AssignmentList({
  onShowLog,
  onEditDuedate,
  onDelete
}: {
  onShowLog: (job: JobSummary) => void;
  onEditDuedate: (assignment: Assignment) => void;
  onDelete: (assignment: Assignment) => void;
}) {
  const { data, error, isPending } = useAssignments();
  const { data: context } = useCourseContext();
  // Without jobs (e.g. not loaded yet) the rows show what is on disk.
  const { data: jobs } = useJobs();
  const generate = useGenerateAssignment();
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
  return (
    <>
      {/* Only starting can fail here; a failed job shows in its row. */}
      {generate.error && !sessionExpired && (
        <div className="mb-4">
          <Alert title={`Could not start generating ${generate.variables}`}>
            {getErrorMessage(generate.error)}
          </Alert>
        </div>
      )}
      <AssignmentTable
        assignments={data.assignments}
        jobs={jobs?.jobs ?? []}
        writable={context?.course.writable ?? false}
        starting={generate.isPending ? generate.variables : undefined}
        onGenerate={assignment => generate.mutate(assignment.name)}
        onShowLog={onShowLog}
        onEditDuedate={onEditDuedate}
        onDelete={onDelete}
      />
    </>
  );
}
