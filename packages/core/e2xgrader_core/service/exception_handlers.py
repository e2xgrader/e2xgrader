"""Every error of the service becomes ``application/problem+json`` (RFC 9457).

See docs/design/teacher-m3a-service-errors-security.md §2.1:

- ``APIError`` (raised by backends and routes): its type, status, title and
  detail, plus its extensions.
- Starlette's ``HTTPException`` (unknown URL, method not allowed, ...): an
  ``about:blank`` problem.
- ``RequestValidationError``: 422 ``urn:e2xgrader:invalid-request`` with the
  invalid fields in ``errors``.
- Anything else: a generic 500 ``urn:e2xgrader:internal-error``. Starlette
  re-raises the exception after the response is sent, so uvicorn still logs
  the traceback.
"""

from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from starlette.responses import Response

from ..errors import APIError

PROBLEM_MEDIA_TYPE = "application/problem+json"
VALIDATION_TYPE = "urn:e2xgrader:invalid-request"
VALIDATION_TITLE = "Invalid request"
VALIDATION_DETAIL = "The request contains invalid values."
INTERNAL_TYPE = APIError.type_uri
INTERNAL_TITLE = APIError.title
INTERNAL_DETAIL = "Something went wrong on the server. The details are in the Jupyter log."


def problem_response(
    status: int,
    title: str,
    detail: str,
    *,
    type_uri: str = "about:blank",
    headers: Mapping[str, str] | None = None,
    extra: Mapping[str, object] | None = None,
) -> JSONResponse:
    body = {"type": type_uri, "title": title, "status": status, "detail": detail, **(extra or {})}
    return JSONResponse(
        jsonable_encoder(body), status_code=status, media_type=PROBLEM_MEDIA_TYPE, headers=headers
    )


async def handle_api_error(request: Request, exc: Exception) -> Response:
    assert isinstance(exc, APIError)
    return problem_response(
        exc.status_code, exc.title, exc.detail, type_uri=exc.type_uri, extra=exc.extra
    )


async def handle_http_exception(request: Request, exc: Exception) -> Response:
    assert isinstance(exc, HTTPException)
    if exc.status_code in (204, 304):  # no body allowed, as in Starlette's own handler
        return Response(status_code=exc.status_code, headers=exc.headers)
    try:
        title = HTTPStatus(exc.status_code).phrase
    except ValueError:
        title = "Error"
    return problem_response(exc.status_code, title, str(exc.detail), headers=exc.headers)


async def handle_validation_error(request: Request, exc: Exception) -> Response:
    assert isinstance(exc, RequestValidationError)
    # Only where and what: Pydantic's "input" would echo the submitted values.
    errors = [{"loc": e["loc"], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return problem_response(
        422,
        VALIDATION_TITLE,
        VALIDATION_DETAIL,
        type_uri=VALIDATION_TYPE,
        extra={"errors": errors},
    )


async def handle_unexpected_error(request: Request, exc: Exception) -> Response:
    return problem_response(500, INTERNAL_TITLE, INTERNAL_DETAIL, type_uri=INTERNAL_TYPE)


def add_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(APIError, handle_api_error)
    app.add_exception_handler(HTTPException, handle_http_exception)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    app.add_exception_handler(Exception, handle_unexpected_error)
