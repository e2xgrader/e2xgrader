from fastapi import APIRouter

from ... import __version__
from ..backend import BackendDep
from ..problems import Problem
from .schemas import ContextResponse, VersionsResponse

router = APIRouter(tags=["context"])


# Plain def: FastAPI runs it in its thread pool, so nbgrader cannot block the event loop.
@router.get(
    "/context",
    responses={503: {"model": Problem, "description": "No course is configured"}},
)
def get_context(backend: BackendDep) -> ContextResponse:
    return ContextResponse(
        course=backend.course(),
        versions=VersionsResponse(e2xgrader=__version__, backend=backend.info()),
    )
