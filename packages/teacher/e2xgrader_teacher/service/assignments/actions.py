"""The ``actions`` of assignments (docs/design/teacher-m4-assignments.md §2.1).

The UI shows an action only when it is true; the backend enforces the same
rules (teacher-mode D5).
"""

from e2xgrader_core.service.backend import Course

from ..backend import Assignment
from .schemas import AssignmentActions, AssignmentCollectionActions


def assignment_actions(
    assignment: Assignment, course: Course, generating: bool
) -> AssignmentActions:
    """``generating``: a generate job for the assignment is queued or running."""
    return AssignmentActions(
        update=course.writable,
        # Submissions that exist only in the gradebook are not visible here;
        # then the backend refuses the delete with a 409 that says why.
        delete=(
            course.writable and assignment.status == "draft" and assignment.num_submissions == 0
        ),
        generate=course.writable and not generating,
    )


def collection_actions(course: Course) -> AssignmentCollectionActions:
    return AssignmentCollectionActions(create=course.writable)
