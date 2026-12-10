"""Errors that the service turns into problem details (RFC 9457).

Framework-free on purpose: backends raise these, and only
``service.exception_handlers`` knows how they become HTTP responses.
See docs/design/teacher-m3a-service-errors-security.md §2.1.

Raise a **specific error**: a subclass of ``NotFound``, ``Forbidden`` or
``Conflict`` (which set the status) with its own ``type_uri``
(``urn:e2xgrader:<kebab-name>``) and ``title``, and a constructor that takes
the ids and builds the ``detail``::

    class AssignmentNotFound(NotFound):
        type_uri = "urn:e2xgrader:assignment-not-found"
        title = "Assignment not found"

        def __init__(self, assignment_id: str):
            super().__init__(
                f"There is no assignment '{assignment_id}'.", assignment_id=assignment_id
            )

The app can then tell problems apart by ``type``. ``detail`` must be a sentence
a user can read, because the app shows it as it is. Keyword arguments become
extension members of the problem; they cannot replace the standard members.

The bases themselves are ``about:blank`` problems (title = HTTP status phrase,
RFC 9457 §4.2.1), like the HTTP errors that Starlette raises.

This module holds the bases and the **noun errors** every mode can meet
(*not found*, *exists*, *read-only*). Errors of one mode's operations live in
that mode's ``errors.py`` and subclass these bases (docs/design/modes.md MD7).
"""

# The members every problem has. Extensions (keyword arguments) cannot replace them.
STANDARD_MEMBERS = frozenset({"type", "title", "status", "detail"})


class APIError(Exception):
    status_code = 500
    type_uri = "urn:e2xgrader:internal-error"
    title = "Internal error"

    def __init__(self, detail: str, **extra: object) -> None:
        clash = STANDARD_MEMBERS & extra.keys()
        if clash:
            raise ValueError(f"Extensions cannot replace standard members: {sorted(clash)}")
        super().__init__(detail)
        self.detail = detail
        self.extra = extra


class NotFound(APIError):
    status_code = 404
    type_uri = "about:blank"
    title = "Not Found"


class Forbidden(APIError):
    status_code = 403
    type_uri = "about:blank"
    title = "Forbidden"


class Conflict(APIError):
    status_code = 409
    type_uri = "about:blank"
    title = "Conflict"


class CourseNotConfigured(APIError):
    """The backend has no course: the service runs, but has nothing to serve yet.

    ``hint`` says how to configure one; only the backend knows how.
    """

    status_code = 503
    type_uri = "urn:e2xgrader:course-not-configured"
    title = "No course configured"

    def __init__(self, hint: str) -> None:
        super().__init__(f"No course is configured. {hint}")


class CourseReadOnly(Forbidden):
    """A write in a course whose directory is read-only (the course hub's grader environment)."""

    type_uri = "urn:e2xgrader:course-read-only"
    title = "Course is read-only"

    def __init__(self) -> None:
        super().__init__("This course is read-only. Nothing can be changed.")


class AssignmentNotFound(NotFound):
    type_uri = "urn:e2xgrader:assignment-not-found"
    title = "Assignment not found"

    def __init__(self, name: str) -> None:
        super().__init__(f"There is no assignment '{name}'.", assignment=name)


class AssignmentExists(Conflict):
    type_uri = "urn:e2xgrader:assignment-exists"
    title = "Assignment exists"

    def __init__(self, name: str) -> None:
        super().__init__(f"An assignment '{name}' exists already.", assignment=name)
