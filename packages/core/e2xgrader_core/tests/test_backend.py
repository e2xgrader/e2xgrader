import os

import nbgrader
import pytest
from traitlets.config import Config

from e2xgrader_core.errors import CourseNotConfigured, CourseReadOnly
from e2xgrader_core.service.backend import ASSIGNMENT_NAME, NO_COURSE_HINT, NbgraderBackend

read_only_dirs_work = pytest.mark.skipif(
    os.geteuid() == 0, reason="root can write to read-only directories"
)


def backend_for(root, course_id: str = "TestCourse-WS25") -> NbgraderBackend:
    config = Config()
    config.CourseDirectory.root = str(root)
    config.CourseDirectory.course_id = course_id
    # Never the machine's real exchange.
    config.Exchange.root = str(root / "exchange")
    return NbgraderBackend(config)


def test_course_from_the_config(tmp_path):
    course = backend_for(tmp_path).course()

    assert course.id == "TestCourse-WS25"
    assert course.title == "TestCourse-WS25"
    assert course.writable is True


@read_only_dirs_work
def test_read_only_course_directory_is_not_writable(tmp_path):
    tmp_path.chmod(0o555)
    try:
        assert backend_for(tmp_path).course().writable is False
    finally:
        tmp_path.chmod(0o755)


def test_missing_course_id_is_a_problem_with_a_hint(tmp_path):
    with pytest.raises(CourseNotConfigured) as error:
        backend_for(tmp_path, course_id="").course()

    assert error.value.status_code == 503
    assert error.value.detail == f"No course is configured. {NO_COURSE_HINT}"


def test_info_names_nbgrader_and_its_version(tmp_path):
    info = backend_for(tmp_path).info()

    assert (info.name, info.version) == ("nbgrader", nbgrader.__version__)


def test_reads_nbgrader_config_from_the_working_directory(tmp_path, monkeypatch):
    # The proxy starts the service in Jupyter's working directory, the course directory.
    (tmp_path / "nbgrader_config.py").write_text("c.CourseDirectory.course_id = 'from-file'\n")
    monkeypatch.chdir(tmp_path)

    assert NbgraderBackend().course().id == "from-file"


# ── Plumbing for the modes' backends ──────────────────────────────────────


def test_require_writable_passes_in_a_writable_course(tmp_path):
    backend_for(tmp_path).require_writable()


@read_only_dirs_work
def test_require_writable_raises_in_a_read_only_course(tmp_path):
    tmp_path.chmod(0o555)
    try:
        with pytest.raises(CourseReadOnly) as error:
            backend_for(tmp_path).require_writable()
    finally:
        tmp_path.chmod(0o755)

    assert error.value.status_code == 403


def test_folder_is_inside_the_course_directory(tmp_path):
    backend = backend_for(tmp_path)

    folder = backend.folder(backend.coursedir.source_directory, "week-03")

    assert os.path.normpath(folder) == str(tmp_path / "source" / "week-03")


def test_api_reads_the_course(tmp_path):
    (tmp_path / "source" / "week-03").mkdir(parents=True)

    assert backend_for(tmp_path).api().get_source_assignments() == {"week-03"}


def test_gradebook_is_the_course_gradebook(tmp_path):
    with backend_for(tmp_path).gradebook() as gradebook:
        gradebook.add_assignment("week-03")

    assert (tmp_path / "gradebook.db").is_file()


@pytest.mark.parametrize("name", ["week-03", "Assignment_1", "a", "3rd"])
def test_assignment_name_accepts(name):
    assert ASSIGNMENT_NAME.fullmatch(name)


@pytest.mark.parametrize("name", ["", "..", ".hidden", "week 3", "a/b", "-week", "_week", "wöche"])
def test_assignment_name_rejects(name):
    # Names become folder names and exchange paths.
    assert not ASSIGNMENT_NAME.fullmatch(name)
