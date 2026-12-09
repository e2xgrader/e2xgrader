"""The FastAPI app. ``create_app`` is the only place where routers are registered.

Routes are prefix-free (``/api/v1/...``), and the app does not know where it
is deployed. jupyter-server-proxy forwards the full path
(``absolute_url: True``), and the server (uvicorn, see ``__main__``) sets the
public prefix, e.g. ``/user/<name>/e2xgrader``, as the ASGI ``root_path``.
Starlette strips it before routing. This is the ASGI convention: with a
stripped path instead, mounted sub-apps such as ``StaticFiles`` resolve files
wrongly. See docs/design/teacher-mode.md §3.2.
"""

from collections.abc import Mapping

from fastapi import APIRouter, FastAPI

from .. import __version__
from .features import Feature
from .version.router import router as version_router

API_PREFIX = "/api/v1"


def create_app(features: Mapping[str, Feature]) -> FastAPI:
    """Build the app from core's routes and the given features, by name.

    The features are passed in (``load_features()`` in production), so tests
    never depend on what is installed.
    """
    app = FastAPI(title="e2xgrader", version=__version__)

    api = APIRouter(prefix=API_PREFIX)
    api.include_router(version_router)
    for name, feature in features.items():
        api.include_router(feature.router, prefix=f"/{name}")
    app.include_router(api)

    return app
