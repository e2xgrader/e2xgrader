import pytest
from fastapi.testclient import TestClient

from e2xgrader_core import __version__
from e2xgrader_core.errors import CourseNotConfigured
from e2xgrader_core.service import backend as backend_module
from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.backend import BackendInfo, Course, get_backend
from e2xgrader_core.service.exception_handlers import PROBLEM_MEDIA_TYPE


class FakeBackend:
    def __init__(self, course: Course | None = None):
        self._course = course

    def course(self) -> Course:
        if self._course is None:
            raise CourseNotConfigured("Configure it.")
        return self._course

    def info(self) -> BackendInfo:
        return BackendInfo(name="fake", version="1.2.3")


def client_with(backend: FakeBackend) -> TestClient:
    app = create_app({})
    app.dependency_overrides[get_backend] = lambda: backend
    return TestClient(app)


def test_context_has_the_course_and_the_versions():
    course = Course(id="TestCourse-WS25", title="TestCourse-WS25", writable=True)

    response = client_with(FakeBackend(course)).get("/api/v1/context")

    assert response.status_code == 200
    assert response.json() == {
        "course": {"id": "TestCourse-WS25", "title": "TestCourse-WS25", "writable": True},
        "versions": {"e2xgrader": __version__, "backend": {"name": "fake", "version": "1.2.3"}},
    }


def test_context_of_a_read_only_course():
    course = Course(id="c", title="c", writable=False)

    response = client_with(FakeBackend(course)).get("/api/v1/context")

    assert response.json()["course"]["writable"] is False


def test_context_without_a_course_is_a_503_problem():
    response = client_with(FakeBackend(course=None)).get("/api/v1/context")

    assert response.status_code == 503
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "urn:e2xgrader:course-not-configured"
    assert response.json()["detail"] == "No course is configured. Configure it."


def test_the_503_is_documented_as_a_problem():
    responses = create_app({}).openapi()["paths"]["/api/v1/context"]["get"]["responses"]

    assert responses["503"]["content"] == {
        PROBLEM_MEDIA_TYPE: {"schema": {"$ref": "#/components/schemas/Problem"}}
    }


@pytest.fixture
def fresh_backend_cache():
    get_backend.cache_clear()
    yield
    get_backend.cache_clear()


def test_backend_is_created_once_and_retried_after_a_failure(monkeypatch, fresh_backend_cache):
    attempts = []

    def create() -> FakeBackend:
        attempts.append(1)
        if len(attempts) == 1:
            raise RuntimeError("broken nbgrader_config.py")
        return FakeBackend()

    monkeypatch.setattr(backend_module, "NbgraderBackend", create)

    with pytest.raises(RuntimeError):
        get_backend()
    first = get_backend()  # retried, because cache does not store the failure
    second = get_backend()  # reused

    assert first is second
    assert len(attempts) == 2
