from fastapi import APIRouter

from ... import __version__
from .schemas import VersionResponse

router = APIRouter(tags=["version"])


@router.get("/version")
def get_version() -> VersionResponse:
    return VersionResponse(version=__version__)
