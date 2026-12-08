"""Errors that the API turns into RFC 9457 problem details.

Framework-free on purpose (as in e2x-course-hub): backends raise these, and
only ``service.exception_handlers`` knows how they become HTTP responses.
`detail` must be a sentence a user can read, because the UI shows it verbatim.
"""


class APIError(Exception):
    status_code = 500
    title = "Internal error"
    type_uri = "about:blank"

    def __init__(self, detail: str, **extra: object):
        super().__init__(detail)
        self.detail = detail
        self.extra = extra


class NotFound(APIError):
    status_code = 404
    title = "Not found"


class Forbidden(APIError):
    status_code = 403
    title = "Forbidden"
