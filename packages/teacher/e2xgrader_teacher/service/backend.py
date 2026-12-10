"""Teacher's nbgrader operations (docs/design/modes.md MD7).

Built on core's plumbing (``e2xgrader_core.service.backend``): it receives
core's backend and adds what only a teacher does. nbgrader is imported only in
``backend.py`` modules; routes get this backend through ``TeacherBackendDep``,
so tests can replace it.
"""

import os
import shutil
from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from e2xgrader_core.errors import AssignmentExists, AssignmentNotFound
from e2xgrader_core.service.backend import ASSIGNMENT_NAME, BackendDep, NbgraderBackend
from fastapi import Depends
from nbgrader.api import MissingEntry
from nbgrader.apps.api import NbGraderAPI
from pydantic import BaseModel

from ..errors import AssignmentNotDeletable


class Assignment(BaseModel):
    """Teacher's view of an assignment, always complete.

    nbgrader's assignment dicts never reach the API: their fields depend on
    whether a gradebook entry exists, and they repeat the due date as display
    strings (docs/design/teacher-m4-assignments.md §3.1).
    """

    name: str
    duedate: datetime | None  # aware, in UTC
    # "released": in the exchange. Without a working exchange, always "draft".
    status: Literal["draft", "released"]
    num_submissions: int


def _to_assignment(data: dict[str, Any]) -> Assignment:
    """Map one of nbgrader's assignment dicts. Its due date is naive UTC."""
    duedate = data["duedate"]
    return Assignment(
        name=data["name"],
        duedate=datetime.fromisoformat(duedate).replace(tzinfo=UTC) if duedate else None,
        status=data["status"],
        num_submissions=data["num_submissions"],
    )


class TeacherBackend:
    def __init__(self, nbgrader: NbgraderBackend) -> None:
        self._nbgrader = nbgrader

    # ── Assignments ─────────────────────────────────────────────────────────
    # An assignment is a folder in source/; its gradebook entry is optional,
    # as in nbgrader. Rules: docs/design/teacher-m4-assignments.md §1, §3.1.

    def list_assignments(self) -> list[Assignment]:
        """Sorted by due date, then name, as nbgrader sorts them."""
        return [_to_assignment(data) for data in self._nbgrader.api().get_assignments()]

    def create_assignment(self, name: str, duedate: datetime | None) -> Assignment:
        if not ASSIGNMENT_NAME.fullmatch(name):
            # The API validates names before they get here.
            raise ValueError(f"Invalid assignment name: {name!r}")
        self._nbgrader.require_writable()
        api = self._nbgrader.api()
        if name in api.get_source_assignments():
            raise AssignmentExists(name)
        with self._nbgrader.gradebook() as gradebook:
            gradebook.update_or_create_assignment(name, duedate=duedate)
        os.makedirs(self._source(name))
        return _to_assignment(api.get_assignment(name))

    def set_duedate(self, name: str, duedate: datetime | None) -> Assignment:
        """``None`` removes the due date."""
        self._nbgrader.require_writable()
        api = self._nbgrader.api()
        self._require_assignment(api, name)
        with self._nbgrader.gradebook() as gradebook:
            gradebook.update_or_create_assignment(name, duedate=duedate)
        return _to_assignment(api.get_assignment(name))

    def delete_assignment(self, name: str) -> None:
        """Only drafts without submissions; removes source, release and the gradebook entry."""
        self._nbgrader.require_writable()
        api = self._nbgrader.api()
        self._require_assignment(api, name)
        assignment = _to_assignment(api.get_assignment(name))
        if assignment.status == "released":
            raise AssignmentNotDeletable(name, "it has been released")
        if assignment.num_submissions:
            raise AssignmentNotDeletable(name, "it has submissions")

        with self._nbgrader.gradebook() as gradebook:
            try:
                entry = gradebook.find_assignment(name)
            except MissingEntry:
                entry = None
            if entry is not None:
                # Submissions can be in the gradebook after submitted/ was cleaned up.
                if entry.submissions:
                    raise AssignmentNotDeletable(name, "it has submissions")
                gradebook.remove_assignment(name)

        # The source folder last: if removing fails, the assignment is still
        # listed and can be deleted again.
        release = self._nbgrader.folder(self._nbgrader.coursedir.release_directory, name)
        if os.path.isdir(release):
            shutil.rmtree(release)
        shutil.rmtree(self._source(name))

    def _require_assignment(self, api: NbGraderAPI, name: str) -> None:
        # A listing, not a path check: source/.. is the course directory.
        if name not in api.get_source_assignments():
            raise AssignmentNotFound(name)

    def _source(self, name: str) -> str:
        return self._nbgrader.folder(self._nbgrader.coursedir.source_directory, name)


def get_teacher_backend(backend: BackendDep) -> TeacherBackend:
    """For each request, on core's cached backend; tests replace this dependency."""
    return TeacherBackend(backend)


# For routes: ``def route(backend: TeacherBackendDep)``.
TeacherBackendDep = Annotated[TeacherBackend, Depends(get_teacher_backend)]
