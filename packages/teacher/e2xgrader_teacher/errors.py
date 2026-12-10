"""Errors of teacher's operations (verbs).

Noun errors that every mode can meet (*assignment not found*, *exists*,
*course read-only*) and the bases are in ``e2xgrader_core.errors``
(docs/design/modes.md MD7).
"""

from e2xgrader_core.errors import Conflict


class AssignmentNotDeletable(Conflict):
    """Only drafts without submissions can be deleted (docs/design/teacher-m4-assignments.md)."""

    type_uri = "urn:e2xgrader:assignment-not-deletable"
    title = "Assignment cannot be deleted"

    def __init__(self, name: str, reason: str) -> None:
        super().__init__(f"The assignment '{name}' cannot be deleted: {reason}.", assignment=name)
