"""Background jobs (docs/design/teacher-m5a-jobs.md, teacher-mode D15).

Without nbgrader: a job's work is a function that returns a result dict in
nbgrader's shape (``success``, and optionally ``log`` and ``error``), so the
runner can be tested with plain functions. Jobs are transient: they say what
is happening and what the last run logged; an assignment's state is read
from disk.
"""

import threading
import traceback
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import cache
from typing import Annotated, Any, Literal

from fastapi import Depends
from pydantic import BaseModel

from ...errors import JobAlreadyRunning, JobNotFound

JobAction = Literal["generate"]  # M5b adds the other workflow actions.
JobStatus = Literal["queued", "running", "succeeded", "failed"]
# Returns a result dict as nbgrader's API does.
Work = Callable[[], dict[str, Any]]


class JobSummary(BaseModel):
    """A job without its output: what ``GET /jobs`` lists, so polling stays cheap."""

    id: str
    assignment: str
    action: JobAction
    status: JobStatus = "queued"
    created: datetime
    started: datetime | None = None
    finished: datetime | None = None

    @property
    def active(self) -> bool:
        return self.status in ("queued", "running")


class Job(JobSummary):
    """A job with what nbgrader logged; ``GET /jobs/{id}``."""

    log: str = ""
    error: str | None = None  # the traceback, if it failed

    def summary(self) -> JobSummary:
        # Not model_validate(self): pydantic returns a subclass instance as is,
        # log included.
        return JobSummary(**self.model_dump(include=set(JobSummary.model_fields)))


def _now() -> datetime:
    return datetime.now(UTC)


class JobRunner:
    """Runs jobs in the background and keeps the latest per assignment and action."""

    def __init__(self) -> None:
        # The one place that decides parallelism (design note §4.1): one
        # worker, so jobs run one at a time, in the order they were submitted.
        # Before raising it, give each job its own log capture (nbgrader logs
        # through a shared logger) and handle gradebook contention (SQLite).
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="e2xgrader-job")
        # Guards the store: the worker thread updates jobs while requests read them.
        self._lock = threading.Lock()
        self._latest: dict[tuple[str, JobAction], Job] = {}

    def submit(self, assignment: str, action: JobAction, work: Work) -> Job:
        """Queue a job; it replaces the previous one for the same assignment and action."""
        with self._lock:
            previous = self._latest.get((assignment, action))
            if previous is not None and previous.active:
                raise JobAlreadyRunning(assignment, action)
            job = Job(id=uuid.uuid4().hex, assignment=assignment, action=action, created=_now())
            self._latest[(assignment, action)] = job
            submitted = job.model_copy()
        self._executor.submit(self._run, job, work)
        return submitted

    def jobs(self) -> list[Job]:
        """The latest job per assignment and action, oldest first."""
        with self._lock:
            jobs = [job.model_copy() for job in self._latest.values()]
        return sorted(jobs, key=lambda job: job.created)

    def job(self, job_id: str) -> Job:
        with self._lock:
            for job in self._latest.values():
                if job.id == job_id:
                    return job.model_copy()
        raise JobNotFound(job_id)

    def is_active(self, assignment: str, action: JobAction) -> bool:
        with self._lock:
            job = self._latest.get((assignment, action))
            return job is not None and job.active

    def _run(self, job: Job, work: Work) -> None:
        self._update(job, status="running", started=_now())
        try:
            result = work()
        except Exception:
            self._update(job, status="failed", finished=_now(), error=traceback.format_exc())
            return
        self._update(
            job,
            status="succeeded" if result.get("success") else "failed",
            finished=_now(),
            log=result.get("log", ""),
            error=result.get("error"),
        )

    def _update(self, job: Job, **changes: Any) -> None:
        with self._lock:
            for name, value in changes.items():
                setattr(job, name, value)


@cache
def get_job_runner() -> JobRunner:
    """One runner per service process: jobs live in its memory (design note §2)."""
    return JobRunner()


# For routes: ``def route(runner: JobRunnerDep)``. Tests replace it through
# ``app.dependency_overrides[get_job_runner]``.
JobRunnerDep = Annotated[JobRunner, Depends(get_job_runner)]
