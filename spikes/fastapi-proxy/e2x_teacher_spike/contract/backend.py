"""The backend contract: what the service needs from a grading backend.

One Protocol per area, so a backend can be assembled from parts and the
service depends only on what it uses. Backends enforce their own rules (e.g.
refuse writes when the course is read-only) and raise ``errors.APIError``s.
"""

from datetime import datetime
from typing import Protocol, runtime_checkable

from .models import Assignment, Course


@runtime_checkable
class CourseBackend(Protocol):
    def course(self) -> Course: ...


@runtime_checkable
class AssignmentBackend(Protocol):
    def list_assignments(self) -> list[Assignment]: ...

    def get_assignment(self, name: str) -> Assignment:
        """Raises ``NotFound`` if there is no such assignment."""
        ...

    def set_duedate(self, name: str, duedate: datetime | None) -> Assignment:
        """Raises ``NotFound``, or ``Forbidden`` if the course is read-only."""
        ...


@runtime_checkable
class Backend(CourseBackend, AssignmentBackend, Protocol):
    """Everything the service needs. Grows with each milestone."""
