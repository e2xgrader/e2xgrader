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
from .jobs.runner import Work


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
    # The student version exists (release/<name>/). Read from disk, never from
    # a job: jobs are transient (docs/design/teacher-m5a-jobs.md §2).
    generated: bool


def _to_assignment(data: dict[str, Any], generated: bool) -> Assignment:
    """Map one of nbgrader's assignment dicts. Its due date is naive UTC."""
    duedate = data["duedate"]
    return Assignment(
        name=data["name"],
        duedate=datetime.fromisoformat(duedate).replace(tzinfo=UTC) if duedate else None,
        status=data["status"],
        num_submissions=data["num_submissions"],
        generated=generated,
    )


class TeacherBackend:
    def __init__(self, nbgrader: NbgraderBackend) -> None:
        self._nbgrader = nbgrader

    # ── Assignments ─────────────────────────────────────────────────────────
    # An assignment is a folder in source/; its gradebook entry is optional,
    # as in nbgrader. Rules: docs/design/teacher-m4-assignments.md §1, §3.1.

    def list_assignments(self) -> list[Assignment]:
        """Sorted by due date, then name, as nbgrader sorts them."""
        return [self._assignment(data) for data in self._nbgrader.api().get_assignments()]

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
        return self._assignment(api.get_assignment(name))

    def set_duedate(self, name: str, duedate: datetime | None) -> Assignment:
        """``None`` removes the due date."""
        self._nbgrader.require_writable()
        api = self._nbgrader.api()
        self._require_assignment(api, name)
        with self._nbgrader.gradebook() as gradebook:
            gradebook.update_or_create_assignment(name, duedate=duedate)
        return self._assignment(api.get_assignment(name))

    def delete_assignment(self, name: str) -> None:
        """Only drafts without submissions; removes source, release and the gradebook entry."""
        self._nbgrader.require_writable()
        api = self._nbgrader.api()
        self._require_assignment(api, name)
        assignment = self._assignment(api.get_assignment(name))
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
        release = self._release(name)
        if os.path.isdir(release):
            shutil.rmtree(release)
        shutil.rmtree(self._source(name))

    # ── Workflow (jobs) ─────────────────────────────────────────────────────
    # Each returns the work for a background job after the request's checks,
    # so their problems come back at once (docs/design/teacher-m5a-jobs.md §3.2).

    def generate_assignment(self, name: str) -> Work:
        """Create the student version in release/<name>/, overwriting an old one."""
        self._nbgrader.require_writable()
        self._require_assignment(self._nbgrader.api(), name)
        # A fresh API object in the job's thread; nbgrader overwrites (force).
        return lambda: self._nbgrader.api().generate_assignment(name)

    def _require_assignment(self, api: NbGraderAPI, name: str) -> None:
        # A listing, not a path check: source/.. is the course directory.
        if name not in api.get_source_assignments():
            raise AssignmentNotFound(name)

    def _source(self, name: str) -> str:
        return self._nbgrader.folder(self._nbgrader.coursedir.source_directory, name)

    def _release(self, name: str) -> str:
        return self._nbgrader.folder(self._nbgrader.coursedir.release_directory, name)

    def _assignment(self, data: dict[str, Any]) -> Assignment:
        # data comes from nbgrader's listing of source/, so the name is safe in a path.
        return _to_assignment(data, generated=os.path.isdir(self._release(data["name"])))


def get_teacher_backend(backend: BackendDep) -> TeacherBackend:
    """For each request, on core's cached backend; tests replace this dependency."""
    return TeacherBackend(backend)


# For routes: ``def route(backend: TeacherBackendDep)``.
TeacherBackendDep = Annotated[TeacherBackend, Depends(get_teacher_backend)]
