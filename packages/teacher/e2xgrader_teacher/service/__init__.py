"""The teacher feature of the e2xgrader service.

Registered through the ``e2xgrader.features`` entry point (see pyproject.toml),
so the service serves the API at ``/api/v1/teacher/`` and the app at
``/teacher/``.
"""

from pathlib import Path

from e2xgrader_core.service.features import AppBundle, Feature
from fastapi import APIRouter

from .assignments.router import router as assignments_router
from .jobs.router import router as jobs_router

# Written by teacher-ui's `vite build` (see teacher-ui/vite.config.ts).
STATIC_DIR = Path(__file__).parent / "static" / "teacher-ui"

router = APIRouter()
router.include_router(assignments_router)
router.include_router(jobs_router)

feature = Feature(
    router=router,
    app=AppBundle(directory=STATIC_DIR, title="e2xgrader"),
)
