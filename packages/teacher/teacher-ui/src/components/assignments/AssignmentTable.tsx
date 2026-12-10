import type { Assignment, AssignmentStatus, JobSummary } from '@api/types';
import { Button } from '@components/ui/Button';
import {
  assignmentActionText,
  assignmentDeleteRule,
  assignmentStatusLabels,
  generatedText
} from '@domain/assignments';
import {
  isJobActive,
  jobActiveRule,
  jobLogText,
  jobStateText
} from '@domain/jobs';
import { formatDuedate } from '@/lib/dates';

const statusClasses: Record<AssignmentStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  released: 'bg-green-100 text-green-800'
};

interface Props {
  assignments: Assignment[];
  /** The latest job per assignment and action (useJobs). */
  jobs: JobSummary[];
  /** The course can be changed (context's course.writable). */
  writable: boolean;
  /** The assignment whose generate request is on its way, if any. */
  starting?: string;
  onGenerate: (assignment: Assignment) => void;
  onShowLog: (job: JobSummary) => void;
  onEditDuedate: (assignment: Assignment) => void;
  onDelete: (assignment: Assignment) => void;
}

// A plain table until the layout settles (teacher-m4-assignments.md §3.3).
// In a writable course every row has the same buttons, so they never move;
// a button is disabled where it cannot be used now, with the reason as its
// tooltip (§1). A read-only course shows none: the top bar says why.
export function AssignmentTable({
  assignments,
  jobs,
  writable,
  starting,
  onGenerate,
  onShowLog,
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
          <th className="px-3 py-2.5 font-semibold">Student version</th>
          <th className="px-3 py-2.5 font-semibold text-right">Submissions</th>
          <th className="px-3 py-2.5">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {assignments.map(assignment => {
          const generateJob = jobs.find(
            job =>
              job.assignment === assignment.name && job.action === 'generate'
          );
          // The jobs show a started job at once; the actions after a refetch.
          const generateBusy =
            starting === assignment.name ||
            (generateJob !== undefined && isJobActive(generateJob));
          const canGenerate = assignment.actions.generate && !generateBusy;
          return (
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
              <td className="border-t border-gray-200 px-3 py-2.5 text-sm">
                <StudentVersion
                  assignment={assignment}
                  job={generateJob}
                  onShowLog={onShowLog}
                />
              </td>
              <td className="border-t border-gray-200 px-3 py-2.5 text-sm text-right text-gray-700">
                {assignment.num_submissions}
              </td>
              <td className="border-t border-gray-200 px-3 py-2.5 text-right whitespace-nowrap">
                {writable && (
                  <Button
                    variant="secondary"
                    size="compact"
                    disabled={!canGenerate}
                    title={
                      canGenerate
                        ? assignmentActionText.generate.description
                        : jobActiveRule
                    }
                    onClick={() => onGenerate(assignment)}
                  >
                    {assignmentActionText.generate.label}
                  </Button>
                )}
                {assignment.actions.update && (
                  <Button
                    variant="secondary"
                    size="compact"
                    className="ml-2"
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
          );
        })}
      </tbody>
    </table>
  );
}

// The latest generate job if there is one, else what is on disk.
function StudentVersion({
  assignment,
  job,
  onShowLog
}: {
  assignment: Assignment;
  job: JobSummary | undefined;
  onShowLog: (job: JobSummary) => void;
}) {
  if (!job) {
    return (
      <span className="text-gray-700">
        {generatedText(assignment.generated)}
      </span>
    );
  }
  const colour =
    job.status === 'failed'
      ? 'text-red-700 font-medium'
      : isJobActive(job)
        ? 'text-gray-500 italic'
        : 'text-gray-700';
  return (
    <span className="whitespace-nowrap">
      <span className={colour}>{jobStateText.generate[job.status]}</span>
      {!isJobActive(job) && (
        <Button
          variant="secondary"
          size="compact"
          className="ml-2"
          title={jobLogText.description}
          onClick={() => onShowLog(job)}
        >
          {jobLogText.label}
        </Button>
      )}
    </span>
  );
}
