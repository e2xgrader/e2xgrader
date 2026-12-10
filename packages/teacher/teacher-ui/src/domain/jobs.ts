import type { JobAction, JobStatus, JobSummary } from '@api/types';

// What a row says about an assignment's latest job.
export const jobStateText = {
  generate: {
    queued: 'Waiting to generate…',
    running: 'Generating…',
    succeeded: 'Generated',
    failed: 'Generate failed'
  }
} satisfies Record<JobAction, Record<JobStatus, string>>;

// On a finished job: opens what nbgrader logged.
export const jobLogText = {
  label: 'Show log',
  description: 'Show what the last run logged, and its error if it failed.'
};

// Tooltip of an action's button while its job is queued or running.
export const jobActiveRule = 'Already queued or running.';

// A job is active until it has ended, either way. Mirrors the runner's
// JobSummary.active (docs/design/teacher-m5a-jobs.md §3.1).
export const isJobActive = (job: JobSummary): boolean =>
  job.status === 'queued' || job.status === 'running';
