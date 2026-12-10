from e2xgrader_core.service.problems import Problem
from fastapi import APIRouter

from .runner import Job, JobRunnerDep
from .schemas import JobCollectionResponse

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("")
def list_jobs(runner: JobRunnerDep) -> JobCollectionResponse:
    """The latest job per assignment and action, without logs."""
    return JobCollectionResponse(jobs=[job.summary() for job in runner.jobs()])


@router.get(
    "/{job_id}",
    responses={404: {"model": Problem, "description": "No such job (or a newer one replaced it)"}},
)
def get_job(job_id: str, runner: JobRunnerDep) -> Job:
    return runner.job(job_id)
