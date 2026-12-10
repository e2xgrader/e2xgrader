import type { JobSummary } from '@api/types';

// A job is active until it has ended, either way. Mirrors the runner's
// JobSummary.active (docs/design/teacher-m5a-jobs.md §3.1).
export const isJobActive = (job: JobSummary): boolean =>
  job.status === 'queued' || job.status === 'running';
