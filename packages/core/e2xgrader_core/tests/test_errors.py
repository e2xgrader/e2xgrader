import pytest

from e2xgrader_core.errors import AssignmentExists, AssignmentNotFound, CourseReadOnly


@pytest.mark.parametrize(
    ("error", "status", "type_uri"),
    [
        (AssignmentNotFound, 404, "urn:e2xgrader:assignment-not-found"),
        (AssignmentExists, 409, "urn:e2xgrader:assignment-exists"),
    ],
)
def test_assignment_errors_name_the_assignment(error, status, type_uri):
    raised = error("week-03")

    assert (raised.status_code, raised.type_uri) == (status, type_uri)
    assert "'week-03'" in raised.detail
    assert raised.extra == {"assignment": "week-03"}


def test_course_read_only_is_forbidden():
    raised = CourseReadOnly()

    assert (raised.status_code, raised.type_uri) == (403, "urn:e2xgrader:course-read-only")
    assert raised.detail == "This course is read-only. Nothing can be changed."
