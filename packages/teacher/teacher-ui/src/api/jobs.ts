import { config } from '@/config';
import { requests } from './client';
import { urlJoin } from './http';
import type { Job, JobCollection } from './types';

const jobsUrl = urlJoin(config.apiUrl, 'teacher', 'jobs');

export const jobAPI = {
  // The latest job per assignment and action, without logs.
  fetchJobs: async (): Promise<JobCollection> =>
    requests.get<JobCollection>(jobsUrl),
  // One job with its log and error.
  fetchJob: async (id: string): Promise<Job> =>
    requests.get<Job>(urlJoin(jobsUrl, encodeURIComponent(id)))
};
