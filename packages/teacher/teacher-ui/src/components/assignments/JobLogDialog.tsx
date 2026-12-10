import type { JobSummary } from '@api/types';
import { Alert } from '@components/ui/Alert';
import { Modal } from '@components/ui/Modal';
import { jobStateText } from '@domain/jobs';
import { useJob } from '@hooks/jobs';
import { getErrorMessage } from '@/lib/errorMessage';

interface Props {
  /** The job whose log is shown; null while the dialog is closed. */
  job: JobSummary | null;
  onClose: () => void;
}

export function JobLogDialog({ job, onClose }: Props) {
  if (job === null) return null;
  return <JobLog summary={job} onClose={onClose} />;
}

const blockClasses =
  'max-h-96 overflow-auto rounded-lg p-3 font-mono text-xs whitespace-pre';

// Mounted only while open: it loads the job with its log (GET /jobs/{id}).
function JobLog({
  summary,
  onClose
}: {
  summary: JobSummary;
  onClose: () => void;
}) {
  const { data: job, error, isPending } = useJob(summary.id);
  // The loaded job is newer than the row's summary, if it is there.
  const status = job?.status ?? summary.status;

  return (
    <Modal
      open
      onClose={onClose}
      size="wide"
      title={`${jobStateText[summary.action][status]}: ${summary.assignment}`}
    >
      {isPending ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : error ? (
        // E.g. a newer job for the assignment has replaced this one.
        <Alert title="Could not load the log">{getErrorMessage(error)}</Alert>
      ) : (
        <div className="space-y-4">
          {job.log ? (
            <pre className={`${blockClasses} bg-gray-50 text-gray-800`}>
              {job.log}
            </pre>
          ) : (
            <p className="text-sm text-gray-500">No log.</p>
          )}
          {job.error && (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-red-700">Error</h3>
              <pre className={`${blockClasses} bg-red-50 text-red-900`}>
                {job.error}
              </pre>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
