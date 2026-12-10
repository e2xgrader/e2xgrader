import threading
import time
from collections.abc import Iterator

import pytest

from e2xgrader_teacher.errors import JobAlreadyRunning, JobNotFound
from e2xgrader_teacher.service.jobs.runner import Job, JobRunner, JobStatus

TIMEOUT = 5  # seconds; only reached if something is broken


class Blocker:
    """Work that blocks until released, so tests decide when a job ends."""

    def __init__(self, result: dict | None = None) -> None:
        self.started = threading.Event()
        self.release = threading.Event()
        self.result = result or {"success": True}

    def __call__(self) -> dict:
        self.started.set()
        assert self.release.wait(TIMEOUT), "never released"
        return self.result


@pytest.fixture
def blockers() -> Iterator[list[Blocker]]:
    """Releases every blocker at the end, so no worker thread is left waiting."""
    created: list[Blocker] = []
    yield created
    for blocker in created:
        blocker.release.set()


@pytest.fixture
def blocker(blockers: list[Blocker]) -> Blocker:
    blockers.append(Blocker())
    return blockers[-1]


def wait_for(runner: JobRunner, job_id: str, status: JobStatus) -> Job:
    """The worker thread updates jobs; poll until this one reaches ``status``."""
    deadline = time.monotonic() + TIMEOUT
    while (job := runner.job(job_id)).status != status:
        assert time.monotonic() < deadline, f"still {job.status}, expected {status}"
        time.sleep(0.01)
    return job


def test_submit_returns_a_queued_job() -> None:
    job = JobRunner().submit("week-01", "generate", lambda: {"success": True})

    assert job.status == "queued"
    assert (job.assignment, job.action) == ("week-01", "generate")
    assert job.started is None and job.finished is None


def test_job_runs_and_succeeds(blocker: Blocker) -> None:
    runner = JobRunner()
    blocker.result = {"success": True, "log": "[INFO] Generated"}
    job = runner.submit("week-01", "generate", blocker)

    assert blocker.started.wait(TIMEOUT)
    running = wait_for(runner, job.id, "running")
    assert running.started is not None and running.finished is None

    blocker.release.set()
    done = wait_for(runner, job.id, "succeeded")
    assert done.log == "[INFO] Generated"
    assert done.error is None
    assert done.finished is not None


def test_failed_result_fails_the_job() -> None:
    runner = JobRunner()
    job = runner.submit(
        "week-01",
        "generate",
        lambda: {"success": False, "log": "[ERROR] broken", "error": "Traceback …"},
    )

    done = wait_for(runner, job.id, "failed")
    assert done.log == "[ERROR] broken"
    assert done.error == "Traceback …"


def test_exception_fails_the_job() -> None:
    def work() -> dict:
        raise RuntimeError("boom")

    runner = JobRunner()
    job = runner.submit("week-01", "generate", work)

    done = wait_for(runner, job.id, "failed")
    assert done.error is not None and "RuntimeError: boom" in done.error


def test_jobs_run_one_at_a_time(blockers: list[Blocker]) -> None:
    first, second = Blocker(), Blocker()
    blockers.extend([first, second])
    runner = JobRunner()
    job1 = runner.submit("week-01", "generate", first)
    job2 = runner.submit("week-02", "generate", second)

    assert first.started.wait(TIMEOUT)
    assert runner.job(job2.id).status == "queued"
    assert not second.started.is_set()

    first.release.set()
    assert second.started.wait(TIMEOUT)
    second.release.set()
    wait_for(runner, job1.id, "succeeded")
    wait_for(runner, job2.id, "succeeded")


def test_one_active_job_per_assignment_and_action(blocker: Blocker) -> None:
    runner = JobRunner()
    runner.submit("week-01", "generate", blocker)

    assert runner.is_active("week-01", "generate")
    with pytest.raises(JobAlreadyRunning):
        runner.submit("week-01", "generate", lambda: {"success": True})
    assert not runner.is_active("week-02", "generate")


def test_a_new_job_replaces_the_finished_one() -> None:
    runner = JobRunner()
    old = runner.submit("week-01", "generate", lambda: {"success": True})
    wait_for(runner, old.id, "succeeded")

    new = runner.submit("week-01", "generate", lambda: {"success": True})

    assert [job.id for job in runner.jobs()] == [new.id]
    with pytest.raises(JobNotFound):
        runner.job(old.id)


def test_jobs_lists_the_latest_per_assignment_oldest_first() -> None:
    runner = JobRunner()
    job1 = runner.submit("week-01", "generate", lambda: {"success": True})
    job2 = runner.submit("week-02", "generate", lambda: {"success": True})

    assert [job.id for job in runner.jobs()] == [job1.id, job2.id]


def test_unknown_job_is_not_found() -> None:
    with pytest.raises(JobNotFound):
        JobRunner().job("nope")


def test_callers_get_copies(blocker: Blocker) -> None:
    runner = JobRunner()
    job = runner.submit("week-01", "generate", blocker)
    blocker.release.set()
    wait_for(runner, job.id, "succeeded")

    # The submitted snapshot does not change behind the caller's back.
    assert job.status == "queued"
