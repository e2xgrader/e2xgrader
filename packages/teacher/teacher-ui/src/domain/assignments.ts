// The app's words for assignments (docs/dev/frontend.md §7.2). Typed against
// the generated schema: a new status or action breaks the build until it has
// a text.
import type {
  AssignmentActions,
  AssignmentCollectionActions,
  AssignmentStatus
} from '@api/types';
import type { ActionTextMap } from './actions';

export const assignmentStatusLabels = {
  draft: 'Draft',
  released: 'Released'
} satisfies Record<AssignmentStatus, string>;

// A copy of the server's rule (e2xgrader_core.service.backend.ASSIGNMENT_NAME)
// for checking while typing. The server decides.
export const assignmentNamePattern = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
export const assignmentNameRule =
  'Use letters, digits, _ and -, starting with a letter or digit.';

export const assignmentCollectionActionText = {
  create: {
    label: 'New assignment',
    description: 'Create an assignment with a name and an optional due date.'
  }
} satisfies ActionTextMap<AssignmentCollectionActions>;

export const assignmentActionText = {
  update: {
    label: 'Edit due date',
    description: 'Set, change or remove the due date.'
  },
  delete: {
    label: 'Delete',
    description:
      'Delete the assignment: its source folder, its generated version and its gradebook entry.'
  },
  generate: {
    label: 'Generate',
    description:
      'Create the student version from the source notebooks, replacing an older one.'
  }
} satisfies ActionTextMap<AssignmentActions>;

// The student version without a job to report (read from disk).
export const generatedText = (generated: boolean) =>
  generated ? 'Generated' : 'Not generated';

// Shown on a disabled Delete. The rule itself, not a reason computed in the
// UI: the server decides (docs/design/teacher-m4-assignments.md §1).
export const assignmentDeleteRule =
  'Only drafts without submissions can be deleted.';
