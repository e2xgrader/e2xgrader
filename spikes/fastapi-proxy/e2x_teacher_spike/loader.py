"""Composition root: picks the backend. No FastAPI here.

The real package loads backends from the entry point group
``e2xgrader_teacher.backends`` (like e2x-course-hub's catalog providers), so
another package can provide one. The spike is not installed, so it uses a dict.
"""

import os

from .backends.nbgrader import NbgraderBackend
from .contract import Backend

BACKENDS = {"nbgrader": NbgraderBackend}


def load_backend(name: str | None = None) -> Backend:
    name = name or os.environ.get("E2X_TEACHER_BACKEND", "nbgrader")
    backend = BACKENDS[name]()
    if not isinstance(backend, Backend):
        raise TypeError(f"Backend {name!r} does not implement the contract.")
    return backend
