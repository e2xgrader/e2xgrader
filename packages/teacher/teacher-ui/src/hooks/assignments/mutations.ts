import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentAPI } from '@api';
import type {
  AssignmentCreate,
  AssignmentUpdate,
  JobCollection,
  JobSummary
} from '@api/types';
// From the keys module, not the index: the hook folders import each other.
import { jobKeys } from '@hooks/jobs/keys';
import { assignmentKeys } from './keys';

// Each mutation refreshes the list, and returns that promise so isPending
// stays true until the new list has arrived (docs/dev/frontend.md §6.3).

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignmentCreate) =>
      assignmentAPI.createAssignment(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: assignmentKeys.all })
  });
}

export function useUpdateAssignmentDuedate(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignmentUpdate) =>
      assignmentAPI.updateAssignment(name, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: assignmentKeys.all })
  });
}

export function useDeleteAssignment(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => assignmentAPI.deleteAssignment(name),
    // No per-assignment query exists yet, so refreshing the list is enough.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: assignmentKeys.all })
  });
}

// Not bound to a name: one mutation serves every row, so an error to start
// shows once, above the table (docs/design/teacher-m5a-jobs.md §4.3).
export function useGenerateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => assignmentAPI.generateAssignment(name),
    onSuccess: (job: JobSummary) => {
      // Cache the queued job at once: a job that ends before the next fetch
      // must still be seen ending, or the assignments are not reloaded
      // (useJobs). It replaces the previous job for the same action.
      queryClient.setQueryData<JobCollection>(jobKeys.all, old => ({
        jobs: [
          ...(old?.jobs ?? []).filter(
            other =>
              other.assignment !== job.assignment || other.action !== job.action
          ),
          job
        ]
      }));
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: jobKeys.all }),
        // actions.generate is false while the job is active.
        queryClient.invalidateQueries({ queryKey: assignmentKeys.all })
      ]);
    }
  });
}
