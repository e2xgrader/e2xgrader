import { queryOptions, useQuery } from '@tanstack/react-query';
import { jobAPI } from '@api';
import type { JobCollection, JobSummary } from '@api/types';
import { isJobActive } from '@domain/jobs';
// From the keys modules, not the indexes: the hook folders import each other.
import { assignmentKeys } from '@hooks/assignments/keys';
import { jobKeys } from './keys';

// Jobs run for seconds to minutes; once a second feels live and costs little
// (GET /jobs carries no logs).
const POLL_INTERVAL_MS = 1000;

const pollWhileActive = (active: boolean) =>
  active ? POLL_INTERVAL_MS : false;

// A job that was active before and has ended now (or was replaced).
function someJobEnded(before: JobSummary[], after: JobSummary[]): boolean {
  return before.filter(isJobActive).some(job => {
    const now = after.find(other => other.id === job.id);
    return !now || !isJobActive(now);
  });
}

const jobsQuery = queryOptions({
  queryKey: jobKeys.all,
  // When a job ends, what it changed on disk shows in the assignments, so
  // they are reloaded (docs/design/teacher-m5a-jobs.md §4.3). Here, not in a
  // component: it runs once per fetch, however many components use the jobs.
  queryFn: async ({ client }): Promise<JobCollection> => {
    const before = client.getQueryData<JobCollection>(jobKeys.all);
    const after = await jobAPI.fetchJobs();
    if (before && someJobEnded(before.jobs, after.jobs)) {
      void client.invalidateQueries({ queryKey: assignmentKeys.all });
    }
    return after;
  },
  // Poll only while something is queued or running.
  refetchInterval: query =>
    pollWhileActive(query.state.data?.jobs.some(isJobActive) ?? false)
});

// The latest job per assignment and action. Starting a job (e.g.
// useGenerateAssignment) adds it, which starts the polling.
export function useJobs() {
  return useQuery(jobsQuery);
}

// One job with its log and error, for the log dialog.
export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: () => jobAPI.fetchJob(id),
    refetchInterval: query =>
      pollWhileActive(query.state.data ? isJobActive(query.state.data) : false)
  });
}
