"""Security of the service behind jupyter-server-proxy.

See docs/design/teacher-m3a-service-errors-security.md §2.3 and §2.4.
Jupyter authenticates every request before the proxy forwards it, but the
proxy does not check XSRF ("defer to proxied apps") and does not add Jupyter's
CSP, so the service does both.
"""

import secrets

from fastapi import FastAPI, Request
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response

from ..errors import Forbidden

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
XSRF_COOKIE = "_xsrf"
FRAME_ANCESTORS = "frame-ancestors 'self'"


class XsrfTokenInvalid(Forbidden):
    type_uri = "urn:e2xgrader:xsrf-token-invalid"
    title = "XSRF token invalid"

    def __init__(self) -> None:
        super().__init__("The request has no valid XSRF token. Reload the page and try again.")


async def check_xsrf(request: Request) -> None:
    """Double-submit check: unsafe requests must echo Jupyter's ``_xsrf`` cookie in a header.

    JupyterLab's clients send ``X-XSRFToken``, frontend.md's ``client.ts``
    sends ``X-CSRFToken``; both are accepted. Requests with an
    ``Authorization`` header are exempt, as in Jupyter: Jupyter has
    authenticated them, and a browser cannot add that header to a cross-site
    request without a CORS preflight, which Jupyter refuses.
    """
    if request.method in SAFE_METHODS or "authorization" in request.headers:
        return
    cookie = request.cookies.get(XSRF_COOKIE)
    header = request.headers.get("x-xsrftoken") or request.headers.get("x-csrftoken")
    # Bytes: compare_digest raises TypeError for non-ASCII str, which would be a 500.
    if not cookie or not header or not secrets.compare_digest(cookie.encode(), header.encode()):
        raise XsrfTokenInvalid()


def add_frame_ancestors(app: FastAPI) -> None:
    """Only the same origin (JupyterLab's app tab) may frame the service's pages.

    Jupyter sends this CSP with its own pages, but proxied responses do not get
    it. A response that sets its own CSP keeps it. The generic 500 for an
    unexpected error is built by Starlette outside all middleware and has no
    header; it is a small JSON body with nothing to frame.
    """

    @app.middleware("http")
    async def frame_ancestors(request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        response.headers.setdefault("Content-Security-Policy", FRAME_ANCESTORS)
        return response
