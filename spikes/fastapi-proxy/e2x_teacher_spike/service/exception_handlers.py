from fastapi import Request
from fastapi.responses import JSONResponse

from ..errors import APIError


async def api_error_handler(request: Request, exc: Exception) -> JSONResponse:
    """Turn APIError subclasses into RFC 9457 problem details."""
    assert isinstance(exc, APIError)
    problem = {
        "type": exc.type_uri,
        "title": exc.title,
        "status": exc.status_code,
        "detail": exc.detail,
        **exc.extra,
    }
    return JSONResponse(problem, status_code=exc.status_code, media_type="application/problem+json")
