import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentAPI } from '@api';
import type { AssignmentCreate, AssignmentUpdate } from '@api/types';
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
