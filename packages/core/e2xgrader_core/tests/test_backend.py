import os

import nbgrader
import pytest
from traitlets.config import Config

from e2xgrader_core.errors import CourseNotConfigured
from e2xgrader_core.service.backend import NO_COURSE_HINT, NbgraderBackend


def backend_for(root, course_id: str = "TestCourse-WS25") -> NbgraderBackend:
    config = Config()
    config.CourseDirectory.root = str(root)
    config.CourseDirectory.course_id = course_id
    return NbgraderBackend(config)


def test_course_from_the_config(tmp_path):
    course = backend_for(tmp_path).course()

    assert course.id == "TestCourse-WS25"
    assert course.title == "TestCourse-WS25"
    assert course.writable is True


@pytest.mark.skipif(os.geteuid() == 0, reason="root can write to read-only directories")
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
