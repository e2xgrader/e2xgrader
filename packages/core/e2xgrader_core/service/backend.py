"""Access to nbgrader: the only module of the service that imports it.

It reads nbgrader's settings and data, turns its failures into
``e2xgrader_core.errors``, and returns the models that the API uses directly.
Routes get the backend through a FastAPI dependency, so tests can replace it.

There is no backend contract (Protocol) yet: it comes when a second
implementation exists, e.g. the planned e2x exchange service (teacher-mode D13).
"""

import os
from functools import cache
from typing import Annotated

import nbgrader
from fastapi import Depends
from nbgrader.apps import NbGrader
from nbgrader.coursedir import CourseDirectory
from pydantic import BaseModel
from traitlets.config import Config

from ..errors import CourseNotConfigured

NO_COURSE_HINT = "Set c.CourseDirectory.course_id in nbgrader_config.py."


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
