import threading
from datetime import UTC, datetime

import pytest
from e2xgrader_core.errors import AssignmentExists, AssignmentNotFound, CourseReadOnly
from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.backend import Course, get_backend
from fastapi.testclient import TestClient

from e2xgrader_teacher.errors import AssignmentNotDeletable
from e2xgrader_teacher.service import feature
from e2xgrader_teacher.service.assignments.actions import assignment_actions
from e2xgrader_teacher.service.backend import Assignment, get_teacher_backend
from e2xgrader_teacher.service.jobs.runner import JobRunner, get_job_runner
from e2xgrader_teacher.tests.test_jobs import wait_for

URL = "/api/v1/teacher/assignments"
WRITABLE = Course(id="C", title="C", writable=True)
READ_ONLY = Course(id="C", title="C", writable=False)


def assignment(name="week-03", status="draft", num_submissions=0, duedate=None, generated=False):
    return Assignment(
        name=name,
        duedate=duedate,
        status=status,
        num_submissions=num_submissions,
        generated=generated,
    )


class FakeCore:
    def __init__(self, course: Course) -> None:
        self._course = course

    def course(self) -> Course:
        return self._course


class FakeTeacher:
    """In memory, raising the real errors."""

    def __init__(self, course: Course, *assignments: Assignment) -> None:
        self._writable = course.writable
        self.assignments = {a.name: a for a in assignments}

    def list_assignments(self):
        return list(self.assignments.values())

    def create_assignment(self, name, duedate):
        self._require_writable()
        if name in self.assignments:
            raise AssignmentExists(name)
        self.assignments[name] = assignment(name, duedate=duedate)
        return self.assignments[name]

    def set_duedate(self, name, duedate):
        self._require_writable()
        self._require(name)
        self.assignments[name] = self.assignments[name].model_copy(update={"duedate": duedate})
        return self.assignments[name]

    def delete_assignment(self, name):
        self._require_writable()
        self._require(name)
        if self.assignments[name].status == "released":
            raise AssignmentNotDeletable(name, "it has been released")
        del self.assignments[name]

    def generate_assignment(self, name):
        self._require_writable()
        self._require(name)
        return self.work

    # What a generate job runs; tests may replace it, e.g. to block.
    def work(self):
        return {"success": True, "log": "[INFO] Generated"}

    def _require_writable(self):
        if not self._writable:
            raise CourseReadOnly()

    def _require(self, name):
        if name not in self.assignments:
            raise AssignmentNotFound(name)


def client_for(
    course: Course, *assignments: Assignment, runner: JobRunner | None = None
) -> tuple[TestClient, FakeTeacher]:
    teacher = FakeTeacher(course, *assignments)
    # A fresh runner per test, never the cached one of the process.
    runner = runner or JobRunner()
    app = create_app({"teacher": feature})
    app.dependency_overrides[get_backend] = lambda: FakeCore(course)
    app.dependency_overrides[get_teacher_backend] = lambda: teacher
    app.dependency_overrides[get_job_runner] = lambda: runner
    # A token request is exempt from the XSRF check, like Jupyter's API clients.
    return TestClient(app, headers={"Authorization": "token test"}), teacher


def problem_type(response) -> str:
    return response.json()["type"]


# ── Listing and actions ───────────────────────────────────────────────────


def test_list_has_assignments_with_actions_and_collection_actions():
    duedate = datetime(2026, 12, 18, 22, 59, tzinfo=UTC)
    client, _ = client_for(WRITABLE, assignment(duedate=duedate))

    response = client.get(URL)

    assert response.status_code == 200
    assert response.json() == {
        "assignments": [
            {
                "name": "week-03",
                "duedate": "2026-12-18T22:59:00Z",
                "status": "draft",
                "num_submissions": 0,
                "generated": False,
                "actions": {"update": True, "delete": True, "generate": True},
            }
        ],
        "actions": {"create": True},
    }


@pytest.mark.parametrize(
    ("status", "num_submissions", "deletable"),
    [("draft", 0, True), ("released", 0, False), ("draft", 3, False)],
)
def test_only_drafts_without_submissions_can_be_deleted(status, num_submissions, deletable):
    subject = assignment(status=status, num_submissions=num_submissions)

    actions = assignment_actions(subject, WRITABLE, generating=False)

    assert actions.update is True
    assert actions.delete is deletable


def test_a_read_only_course_offers_no_write_actions():
    client, _ = client_for(READ_ONLY, assignment())

    body = client.get(URL).json()

    assert body["actions"] == {"create": False}
    assert body["assignments"][0]["actions"] == {
        "update": False,
        "delete": False,
        "generate": False,
    }


# ── Create ────────────────────────────────────────────────────────────────


def test_create_answers_201_with_the_assignment():
    client, teacher = client_for(WRITABLE)

    response = client.post(URL, json={"name": "week-03", "duedate": "2026-12-18T23:59:00+01:00"})

    assert response.status_code == 201
    assert response.json()["name"] == "week-03"
    assert teacher.assignments["week-03"].duedate == datetime(2026, 12, 18, 22, 59, tzinfo=UTC)


@pytest.mark.parametrize("name", ["", "..", "week 3", "week-3!", "-week", "a/b"])
def test_create_rejects_invalid_names(name):
    client, teacher = client_for(WRITABLE)

    response = client.post(URL, json={"name": name})

    assert response.status_code == 422
    assert problem_type(response) == "urn:e2xgrader:invalid-request"
    assert teacher.assignments == {}


def test_create_rejects_a_duedate_without_time_zone():
    client, _ = client_for(WRITABLE)

    response = client.post(URL, json={"name": "week-03", "duedate": "2026-12-18T23:59:00"})

    assert response.status_code == 422


def test_create_an_existing_assignment_is_a_conflict():
    client, _ = client_for(WRITABLE, assignment())

    response = client.post(URL, json={"name": "week-03"})

    assert response.status_code == 409
    assert problem_type(response) == "urn:e2xgrader:assignment-exists"


def test_create_in_a_read_only_course_is_forbidden():
    client, _ = client_for(READ_ONLY)

    response = client.post(URL, json={"name": "week-03"})

    assert response.status_code == 403
    assert problem_type(response) == "urn:e2xgrader:course-read-only"


# ── Due date ──────────────────────────────────────────────────────────────


def test_clear_the_duedate():
    duedate = datetime(2026, 12, 18, 22, 59, tzinfo=UTC)
    client, _ = client_for(WRITABLE, assignment(duedate=duedate))

    response = client.patch(f"{URL}/week-03", json={"duedate": None})

    assert response.status_code == 200
    assert response.json()["duedate"] is None


def test_update_needs_an_explicit_duedate():
    client, _ = client_for(WRITABLE, assignment())

    assert client.patch(f"{URL}/week-03", json={}).status_code == 422


def test_update_an_unknown_assignment_is_not_found():
    client, _ = client_for(WRITABLE)

    response = client.patch(f"{URL}/missing", json={"duedate": None})

    assert response.status_code == 404
    assert problem_type(response) == "urn:e2xgrader:assignment-not-found"


# ── Delete ────────────────────────────────────────────────────────────────


def test_delete_answers_204_without_a_body():
    client, teacher = client_for(WRITABLE, assignment())

    response = client.delete(f"{URL}/week-03")

    assert response.status_code == 204
    assert response.content == b""
    assert teacher.assignments == {}


def test_delete_a_released_assignment_is_a_conflict_that_says_why():
    client, _ = client_for(WRITABLE, assignment(status="released"))

    response = client.delete(f"{URL}/week-03")

    assert response.status_code == 409
    assert problem_type(response) == "urn:e2xgrader:assignment-not-deletable"
    assert response.json()["detail"].endswith("it has been released.")


# ── Generate and jobs ─────────────────────────────────────────────────────

JOBS_URL = "/api/v1/teacher/jobs"


def test_generate_answers_202_with_a_queued_job_without_log():
    client, _ = client_for(WRITABLE, assignment())

    response = client.post(f"{URL}/week-03/generate")

    assert response.status_code == 202
    job = response.json()
    assert (job["assignment"], job["action"], job["status"]) == ("week-03", "generate", "queued")
    assert "log" not in job


@pytest.mark.parametrize(
    ("course", "name", "status_code", "type_uri"),
    [
        (READ_ONLY, "week-03", 403, "urn:e2xgrader:course-read-only"),
        (WRITABLE, "missing", 404, "urn:e2xgrader:assignment-not-found"),
    ],
    ids=["read-only", "unknown"],
)
def test_generate_problems(course, name, status_code, type_uri):
    client, _ = client_for(course, assignment())

    response = client.post(f"{URL}/{name}/generate")

    assert response.status_code == status_code
    assert problem_type(response) == type_uri


def test_a_second_generate_while_one_is_active_is_a_conflict():
    runner = JobRunner()
    client, teacher = client_for(WRITABLE, assignment(), runner=runner)
    release = threading.Event()

    def blocked():
        release.wait(5)
        return {"success": True}

    teacher.work = blocked
    try:
        first = client.post(f"{URL}/week-03/generate")
        second = client.post(f"{URL}/week-03/generate")
        listed = client.get(URL).json()
    finally:
        release.set()

    assert second.status_code == 409
    assert problem_type(second) == "urn:e2xgrader:job-already-running"
    assert listed["assignments"][0]["actions"]["generate"] is False
    wait_for(runner, first.json()["id"], "succeeded")


def test_jobs_lists_summaries_and_one_job_has_the_log():
    runner = JobRunner()
    client, _ = client_for(WRITABLE, assignment(), runner=runner)
    job_id = client.post(f"{URL}/week-03/generate").json()["id"]
    wait_for(runner, job_id, "succeeded")

    listed = client.get(JOBS_URL).json()["jobs"]
    detail = client.get(f"{JOBS_URL}/{job_id}").json()

    assert [job["id"] for job in listed] == [job_id]
    assert "log" not in listed[0]
    assert detail["status"] == "succeeded"
    assert (detail["log"], detail["error"]) == ("[INFO] Generated", None)


def test_an_unknown_job_is_not_found():
    client, _ = client_for(WRITABLE)

    response = client.get(f"{JOBS_URL}/nope")

    assert response.status_code == 404
    assert problem_type(response) == "urn:e2xgrader:job-not-found"
