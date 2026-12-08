import secrets

from fastapi import Request

from ...contract import Backend, Course
from ...errors import Forbidden

_SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_backend(request: Request) -> Backend:
    """The backend chosen by the loader, stored on the app by ``create_app``."""
    return request.app.state.backend


def get_course(request: Request) -> Course:
    return get_backend(request).course()


def check_xsrf(request: Request) -> None:
    """Double-submit check: the ``_xsrf`` cookie must be echoed in a header.

    Jupyter sets the cookie. The frontend guide sends ``X-CSRFToken``; Jupyter's
    own clients send ``X-XSRFToken``. Accept both.
    """
    if request.method in _SAFE_METHODS:
        return
    cookie = request.cookies.get("_xsrf")
    header = request.headers.get("X-CSRFToken") or request.headers.get("X-XSRFToken")
    if not cookie or not header or not secrets.compare_digest(cookie, header):
        raise Forbidden("The request has no valid XSRF token. Reload the page and try again.")
