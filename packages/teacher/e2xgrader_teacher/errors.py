"""Errors of teacher's operations (verbs).

Noun errors that every mode can meet (*assignment not found*, *exists*,
*course read-only*) and the bases are in ``e2xgrader_core.errors``
(docs/design/modes.md MD7).
"""

from e2xgrader_core.errors import Conflict, NotFound


class AssignmentNotDeletable(Conflict):
    """Only drafts without submissions can be deleted (docs/design/teacher-m4-assignments.md)."""

    type_uri = "urn:e2xgrader:assignment-not-deletable"
    title = "Assignment cannot be deleted"

    def __init__(self, name: str, reason: str) -> None:
        super().__init__(f"The assignment '{name}' cannot be deleted: {reason}.", assignment=name)


class JobAlreadyRunning(Conflict):
    """One job per assignment and action at a time (docs/design/teacher-m5a-jobs.md)."""

    type_uri = "urn:e2xgrader:job-already-running"
    title = "Job already running"

    def __init__(self, assignment: str, action: str) -> None:
        super().__init__(
            f"A {action} job for the assignment '{assignment}' is already queued or running.",
            assignment=assignment,
            action=action,
        )


class JobNotFound(NotFound):
    type_uri = "urn:e2xgrader:job-not-found"
    title = "Job not found"

    def __init__(self, job_id: str) -> None:
        super().__init__(
            f"There is no job '{job_id}'. Only the latest job per assignment and action is kept.",
            job=job_id,
        )
