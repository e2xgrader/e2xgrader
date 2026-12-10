"""Response models of /api/v1/teacher/jobs (docs/design/teacher-m5a-jobs.md §3).

The jobs themselves are the runner's models (``JobSummary``, ``Job``).
"""

from pydantic import BaseModel

from .runner import JobSummary


class JobCollectionResponse(BaseModel):
    jobs: list[JobSummary]
