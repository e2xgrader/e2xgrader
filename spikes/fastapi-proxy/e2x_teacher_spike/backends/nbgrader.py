"""The contract implemented on top of nbgrader 0.9.

The only module that imports nbgrader. It maps nbgrader's SQLAlchemy models
onto the contract's models and its exceptions onto ``errors``.
"""

import os
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime

from nbgrader.api import Gradebook, MissingEntry
from nbgrader.apps import NbGrader
from nbgrader.coursedir import CourseDirectory
from traitlets.config import Config

from ..contract import Assignment, Course
from ..errors import Forbidden, NotFound


def load_nbgrader_config() -> Config:
    """nbgrader_config.py from the working directory and the Jupyter config paths."""
    app = NbGrader()
    app.initialize([])
    return app.config


class NbgraderBackend:
    def __init__(self, config: Config | None = None):
        self._coursedir = CourseDirectory(config=config or load_nbgrader_config())

    @contextmanager
    def _gradebook(self) -> Iterator[Gradebook]:
        # A new Gradebook per call and always closed: nbgrader's API leaks
        # sessions when a Gradebook is not used as a context manager.
        with Gradebook(self._coursedir.db_url, self._coursedir.course_id) as gb:
            yield gb

    def course(self) -> Course:
        return Course(
            course_id=self._coursedir.course_id,
            writable=os.access(self._coursedir.root, os.W_OK),
        )

    def list_assignments(self) -> list[Assignment]:
        with self._gradebook() as gb:
            return [self._to_assignment(a) for a in gb.assignments]

    def get_assignment(self, name: str) -> Assignment:
        with self._gradebook() as gb:
            return self._to_assignment(self._find(gb, name))

    def set_duedate(self, name: str, duedate: datetime | None) -> Assignment:
        if not self.course().writable:
            raise Forbidden("The course directory is read-only, so assignments cannot be changed.")
        with self._gradebook() as gb:
            assignment = self._find(gb, name)
            # nbgrader stores naive UTC datetimes.
            assignment.duedate = duedate.astimezone(UTC).replace(tzinfo=None) if duedate else None
            gb.db.commit()
            return self._to_assignment(assignment)

    @staticmethod
    def _find(gb: Gradebook, name: str):
        try:
            return gb.find_assignment(name)
        except MissingEntry:
            raise NotFound(f"There is no assignment named “{name}”.") from None

    @staticmethod
    def _to_assignment(assignment) -> Assignment:
        result = Assignment.model_validate(assignment, from_attributes=True)
        if result.duedate is not None:
            result.duedate = result.duedate.replace(tzinfo=UTC)
        return result
