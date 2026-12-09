"""Problem details in the OpenAPI document.

See docs/design/teacher-m3a-service-errors-security.md §2.2. The ``/api/v1``
router declares ``PROBLEM_RESPONSES`` for every route, so the generated types
of the app know the shape of every error.
"""

from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict

from .exception_handlers import PROBLEM_MEDIA_TYPE


class Problem(BaseModel):
    """A problem details object (RFC 9457).

    A problem type may add extension members (e.g. ``assignment_id``), hence
    ``extra="allow"``.
    """

    model_config = ConfigDict(extra="allow")

    type: str
    title: str
    status: int
    detail: str


class ValidationIssue(BaseModel):
    loc: list[str | int]
    msg: str
    type: str


class ValidationProblem(Problem):
    """``urn:e2xgrader:invalid-request`` (422) with the invalid fields."""

    errors: list[ValidationIssue]


# 422 replaces FastAPI's HTTPValidationError; "default" types every other error status.
PROBLEM_RESPONSES: dict[int | str, dict[str, Any]] = {
    422: {"model": ValidationProblem, "description": "Invalid request"},
    "default": {"model": Problem, "description": "Error"},
}


def use_problem_media_type(app: FastAPI) -> None:
    """List error responses under ``application/problem+json``, as the service sends them.

    FastAPI always lists a response ``model`` under the route's media type
    (``application/json``) and has no option to change that.
    """
    build_openapi = app.openapi

    def openapi() -> dict[str, Any]:
        schema = build_openapi()  # cached by FastAPI after the first call
        for path_item in schema.get("paths", {}).values():
            for operation in path_item.values():
                for status, response in operation.get("responses", {}).items():
                    content = response.get("content", {})
                    if _is_error(status) and "application/json" in content:
                        content[PROBLEM_MEDIA_TYPE] = content.pop("application/json")
        return schema

    app.openapi = openapi  # type: ignore[method-assign]


def _is_error(status: str) -> bool:
    return status == "default" or status[:1] in ("4", "5")
