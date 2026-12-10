import os
from datetime import UTC, datetime, timedelta, timezone

import nbformat
import pytest
from e2xgrader_core.errors import AssignmentExists, AssignmentNotFound, CourseReadOnly
from e2xgrader_core.service.backend import NbgraderBackend
from nbgrader.api import Gradebook
from traitlets.config import Config

from e2xgrader_teacher.errors import AssignmentNotDeletable
from e2xgrader_teacher.service.backend import TeacherBackend

COURSE = "TestCourse-WS25"
CET = timezone(timedelta(hours=1))


def backend_for(root) -> TeacherBackend:
    config = Config()
    config.CourseDirectory.root = str(root)
    config.CourseDirectory.course_id = COURSE
    # Never the machine's real exchange; it exists only where a test creates it.
    config.Exchange.root = str(root / "exchange")
    return TeacherBackend(NbgraderBackend(config))


def make_source(root, name: str) -> None:
    (root / "source" / name).mkdir(parents=True)


def make_notebook(root, name: str, text: str | None = None) -> None:
    """A notebook in source/<name>/: an empty, valid one unless ``text`` is given."""
    path = root / "source" / name / "task.ipynb"
    path.write_text(text if text is not None else nbformat.writes(nbformat.v4.new_notebook()))


def gradebook_for(root) -> Gradebook:
    return Gradebook(f"sqlite:///{root / 'gradebook.db'}", COURSE)


def test_lists_source_folders_with_and_without_gradebook_entry(tmp_path):
    backend = backend_for(tmp_path)
    make_source(tmp_path, "no-entry")
    backend.create_assignment("dated", datetime(2026, 12, 18, 23, 59, tzinfo=CET))

    listed = backend.list_assignments()

    # nbgrader's order: assignments with a due date first.
    assert [a.name for a in listed] == ["dated", "no-entry"]
    assert listed[0].duedate == datetime(2026, 12, 18, 22, 59, tzinfo=UTC)
    assert listed[1].duedate is None
    assert all(a.status == "draft" and a.num_submissions == 0 for a in listed)


def test_create_makes_the_source_folder(tmp_path):
    created = backend_for(tmp_path).create_assignment("week-03", None)

    assert (created.name, created.duedate, created.status) == ("week-03", None, "draft")
    assert (tmp_path / "source" / "week-03").is_dir()


def test_create_an_existing_assignment_is_a_conflict(tmp_path):
    make_source(tmp_path, "week-03")

    with pytest.raises(AssignmentExists):
        backend_for(tmp_path).create_assignment("week-03", None)


@pytest.mark.parametrize("name", ["", "..", "week 3", "a/b", "-week"])
def test_create_rejects_invalid_names(tmp_path, name):
    with pytest.raises(ValueError):
        backend_for(tmp_path).create_assignment(name, None)


def test_set_and_clear_the_duedate(tmp_path):
    backend = backend_for(tmp_path)
    make_source(tmp_path, "week-03")
    duedate = datetime(2026, 12, 18, 22, 59, tzinfo=UTC)

    assert backend.set_duedate("week-03", duedate).duedate == duedate
    assert backend.set_duedate("week-03", None).duedate is None


def test_set_the_duedate_of_an_unknown_assignment_is_not_found(tmp_path):
    with pytest.raises(AssignmentNotFound):
        backend_for(tmp_path).set_duedate("missing", None)


def test_delete_removes_source_release_and_gradebook_entry(tmp_path):
    backend = backend_for(tmp_path)
    backend.create_assignment("week-03", None)
    (tmp_path / "release" / "week-03").mkdir(parents=True)

    backend.delete_assignment("week-03")

    assert not (tmp_path / "source" / "week-03").exists()
    assert not (tmp_path / "release" / "week-03").exists()
    with gradebook_for(tmp_path) as gradebook:
        assert gradebook.assignments == []


@pytest.mark.parametrize("name", ["missing", ".."])
def test_delete_an_unknown_assignment_is_not_found(tmp_path, name):
    # source/.. is the course directory itself: it must never be deleted.
    with pytest.raises(AssignmentNotFound):
        backend_for(tmp_path).delete_assignment(name)
    assert tmp_path.is_dir()


def test_delete_a_released_assignment_is_refused(tmp_path):
    make_source(tmp_path, "week-03")
    (tmp_path / "exchange" / COURSE / "outbound" / "week-03").mkdir(parents=True)

    with pytest.raises(AssignmentNotDeletable) as error:
        backend_for(tmp_path).delete_assignment("week-03")

    assert "released" in error.value.detail
    assert (tmp_path / "source" / "week-03").is_dir()


def test_delete_with_a_submitted_folder_is_refused(tmp_path):
    make_source(tmp_path, "week-03")
    (tmp_path / "submitted" / "student-1" / "week-03").mkdir(parents=True)

    with pytest.raises(AssignmentNotDeletable) as error:
        backend_for(tmp_path).delete_assignment("week-03")

    assert "submissions" in error.value.detail


def test_delete_with_submissions_only_in_the_gradebook_is_refused(tmp_path):
    backend = backend_for(tmp_path)
    backend.create_assignment("week-03", None)
    with gradebook_for(tmp_path) as gradebook:
        gradebook.add_student("student-1")
        gradebook.add_submission("week-03", "student-1")

    with pytest.raises(AssignmentNotDeletable):
        backend.delete_assignment("week-03")
    assert (tmp_path / "source" / "week-03").is_dir()


def test_generate_creates_the_student_version(tmp_path):
    backend = backend_for(tmp_path)
    backend.create_assignment("week-03", None)
    make_notebook(tmp_path, "week-03")
    assert backend.list_assignments()[0].generated is False

    work = backend.generate_assignment("week-03")
    result = work()

    assert result["success"], result.get("error")
    assert (tmp_path / "release" / "week-03" / "task.ipynb").is_file()
    assert backend.list_assignments()[0].generated is True


def test_generate_reports_a_broken_notebook_as_a_failed_result(tmp_path):
    backend = backend_for(tmp_path)
    make_source(tmp_path, "week-03")
    make_notebook(tmp_path, "week-03", text="not a notebook")

    result = backend.generate_assignment("week-03")()

    assert result["success"] is False
    assert result["error"]


@pytest.mark.parametrize("name", ["missing", ".."])
def test_generate_an_unknown_assignment_is_not_found(tmp_path, name):
    # Checked in the request, before any work exists.
    with pytest.raises(AssignmentNotFound):
        backend_for(tmp_path).generate_assignment(name)


@pytest.mark.skipif(os.geteuid() == 0, reason="root can write to read-only directories")
@pytest.mark.parametrize(
    "write",
    [
        lambda backend: backend.create_assignment("new", None),
        lambda backend: backend.set_duedate("week-03", None),
        lambda backend: backend.delete_assignment("week-03"),
        lambda backend: backend.generate_assignment("week-03"),
    ],
    ids=["create", "duedate", "delete", "generate"],
)
def test_writes_in_a_read_only_course_are_forbidden(tmp_path, write):
    make_source(tmp_path, "week-03")
    tmp_path.chmod(0o555)
    try:
        with pytest.raises(CourseReadOnly):
            write(backend_for(tmp_path))
    finally:
        tmp_path.chmod(0o755)


def test_not_deletable_names_the_assignment_and_the_reason():
    error = AssignmentNotDeletable("week-03", "it has been released")

    assert (error.status_code, error.type_uri) == (409, "urn:e2xgrader:assignment-not-deletable")
    assert error.detail == "The assignment 'week-03' cannot be deleted: it has been released."
    assert error.extra == {"assignment": "week-03"}
