"""The FastAPI app. ``create_app`` is the only place where routers are registered.

Routes are prefix-free (``/api/v1/...``), and the app does not know where it
is deployed. jupyter-server-proxy strips the public prefix, e.g.
``/user/<name>/e2xgrader`` (``absolute_url: False``). The server (uvicorn, see
``__main__``) puts it back: it prepends it to the path and sets it as the ASGI
``root_path``, as the ASGI spec requires. Starlette strips it again for
routing, and mounted sub-apps such as ``StaticFiles`` see a consistent path.
See docs/design/teacher-mode.md §3.2.
"""

from collections.abc import Mapping

from fastapi import APIRouter, Depends, FastAPI

from .context.router import router as context_router
from .exception_handlers import add_exception_handlers
from .feature_apps import mount_feature_app
from .features import Feature
from .problems import PROBLEM_RESPONSES, use_problem_media_type
from .security import add_frame_ancestors, check_xsrf
from .version.router import router as version_router

# The OpenAPI document's info.version is the version of the API, not of the
# package (that is GET /api/v1/version). It keeps the committed openapi.json
# the same in every environment and across releases.
API_VERSION = "1"
API_PREFIX = f"/api/v{API_VERSION}"


def create_app(features: Mapping[str, Feature]) -> FastAPI:
    """Build the app from core's routes and the given features, by name.

    The features are passed in (``load_features()`` in production), so tests
    never depend on what is installed.
    """
    app = FastAPI(title="e2xgrader", version=API_VERSION)
    add_exception_handlers(app)
    add_frame_ancestors(app)
    use_problem_media_type(app)

    # Router-level responses and dependencies reach every route included below,
    # features too, so no feature can forget the XSRF check.
    api = APIRouter(
        prefix=API_PREFIX, responses=PROBLEM_RESPONSES, dependencies=[Depends(check_xsrf)]
    )
    api.include_router(version_router)
    api.include_router(context_router)
    for name, feature in features.items():
        api.include_router(feature.router, prefix=f"/{name}")
    app.include_router(api)

    for name, feature in features.items():
        if feature.app is not None:
            mount_feature_app(app, name, feature.app, api_prefix=API_PREFIX)

    return app
