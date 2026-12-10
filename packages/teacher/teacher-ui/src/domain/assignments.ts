// The app's words for assignments (docs/dev/frontend.md §7.2). Typed against
// the generated schema: a new status breaks the build until it has a label.
import type { AssignmentStatus } from '@api/types';

export const assignmentStatusLabels: Record<AssignmentStatus, string> = {
  draft: 'Draft',
  released: 'Released'
};
