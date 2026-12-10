import { config } from '@/config';
import { requests } from './client';
import { urlJoin } from './http';
import type {
  Assignment,
  AssignmentCollection,
  AssignmentCreate,
  AssignmentUpdate,
  JobSummary
} from './types';

const assignmentsUrl = urlJoin(config.apiUrl, 'teacher', 'assignments');

// Encoded: assignments made outside the app may have names the app would
// not allow (spaces, umlauts).
const assignmentUrl = (name: string) =>
  urlJoin(assignmentsUrl, encodeURIComponent(name));

export const assignmentAPI = {
  fetchAssignments: async (): Promise<AssignmentCollection> =>
    requests.get<AssignmentCollection>(assignmentsUrl),
  createAssignment: async (body: AssignmentCreate): Promise<Assignment> =>
    requests.post<Assignment>(assignmentsUrl, body),
  updateAssignment: async (
    name: string,
    body: AssignmentUpdate
  ): Promise<Assignment> =>
    requests.patch<Assignment>(assignmentUrl(name), body),
  deleteAssignment: async (name: string): Promise<void> =>
    requests.delete(assignmentUrl(name)),
  // Starts a background job; follow it with jobAPI.fetchJobs.
  generateAssignment: async (name: string): Promise<JobSummary> =>
    requests.post<JobSummary>(urlJoin(assignmentUrl(name), 'generate'))
};
