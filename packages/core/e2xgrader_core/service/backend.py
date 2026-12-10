"""nbgrader plumbing that every mode's backend needs (docs/design/modes.md MD7).

It reads nbgrader's settings, gives the course, checks whether the course can
be changed, and creates nbgrader's API, gradebook and course folder paths. A
mode's own operations (teacher: assignments, grading; student: fetch, submit)
live in that mode's ``service/backend.py`` and use these helpers. nbgrader is
imported only in ``backend.py`` modules; routes get the backends through
FastAPI dependencies, so tests can replace them.

There is no backend contract (Protocol) yet: it comes when a second
implementation exists, e.g. the planned e2x exchange service (teacher-mode D13).
"""

import os
import re
from functools import cache
from typing import Annotated

import nbgrader
from fastapi import Depends
from nbgrader.api import Gradebook
from nbgrader.apps import NbGrader
from nbgrader.apps.api import NbGraderAPI
from nbgrader.coursedir import CourseDirectory
from pydantic import BaseModel
from traitlets.config import Config

from ..errors import CourseNotConfigured, CourseReadOnly

NO_COURSE_HINT = "Set c.CourseDirectory.course_id in nbgrader_config.py."

# Names of new assignments, in every mode. They become folder names and
# exchange paths, so no spaces, dots or slashes. Existing assignments with
# other names are still listed.
ASSIGNMENT_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*")


class Course(BaseModel):
    id: str
    title: str
    # False when the course directory is read-only (the course hub's grader environment).
    writable: bool


class BackendInfo(BaseModel):
    name: str
    version: str


def load_nbgrader_config() -> Config:
    """Read the config as nbgrader's CLI does.

    That is ``nbgrader_config.py`` in the working directory (the proxy starts
    the service in Jupyter's working directory) plus Jupyter's config paths.
    """
    app = NbGrader()
    app.initialize([])
    return app.config


class NbgraderBackend:
    def __init__(self, config: Config | None = None) -> None:
        if config is None:
            config = load_nbgrader_config()
        self._config = config
        self._coursedir = CourseDirectory(config=config)

    def course(self) -> Course:
        """The course of this workspace. Raises ``CourseNotConfigured`` if there is none."""
        course_id = self._coursedir.course_id
        if not course_id:
            raise CourseNotConfigured(NO_COURSE_HINT)
        return Course(
            id=course_id,
            title=course_id,  # nbgrader has no course title
            writable=os.access(self._coursedir.root, os.W_OK),
        )

    def info(self) -> BackendInfo:
        return BackendInfo(name="nbgrader", version=nbgrader.__version__)

    # ── Plumbing for the modes' backends ──────────────────────────────────

    @property
    def coursedir(self) -> CourseDirectory:
        """nbgrader's course directory settings (folder names, root)."""
        return self._coursedir

    def require_writable(self) -> None:
        """Call before every change: raises ``CourseReadOnly`` in a read-only course."""
        if not self.course().writable:
            raise CourseReadOnly()

    def api(self) -> NbGraderAPI:
        """nbgrader's high-level API.

        New for each call: it reads the exchange (e.g. which assignments are
        released) when it is created.
        """
        return NbGraderAPI(coursedir=self._coursedir, config=self._config)

    def gradebook(self) -> Gradebook:
        """The course's gradebook; use it as a context manager so it is closed.

        New for each call: routes run in FastAPI's thread pool, and a
        gradebook's database session must not be shared between threads.
        """
        return Gradebook(self._coursedir.db_url, self._coursedir.course_id)

    def folder(self, directory: str, assignment: str) -> str:
        """An assignment's folder in one of nbgrader's course directories.

        E.g. ``folder(backend.coursedir.source_directory, "week-03")``. It does
        not check that the assignment exists; check against a listing first,
        because ``folder(..., "..")`` is the course directory itself.
        """
        return self._coursedir.format_path(directory, ".", assignment)


@cache
def get_backend() -> NbgraderBackend:
    """The backend, created on the first request that needs it and reused afterwards.

    Not at start-up: if creating it fails (e.g. a broken nbgrader_config.py),
    that request gets a problem response, the service keeps running, and the
    next request tries again (``cache`` does not store exceptions). Changes to
    nbgrader_config.py need a restart of Jupyter, as with nbgrader itself.
    """
    return NbgraderBackend()


# For routes: ``def route(backend: BackendDep)``. Tests replace it through
# ``app.dependency_overrides[get_backend]``.
BackendDep = Annotated[NbgraderBackend, Depends(get_backend)]
