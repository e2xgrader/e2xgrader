"""The FastAPI app. ``create_app`` is the only place routers are registered.

Routes are prefix-free. jupyter-server-proxy forwards the full path
(``absolute_url: True``), and the public prefix ``{base_url}e2xgrader-teacher``
is set as ``root_path``, which Starlette removes before routing. This is the
ASGI convention; with a stripped path, mounted sub-apps such as StaticFiles
resolve files wrongly. The OpenAPI paths stay deployment independent.
"""

import json
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from ..contract import Backend
from ..errors import APIError
from .assignments.router import router as assignments_router
from .common.dependencies import check_xsrf
from .exception_handlers import api_error_handler

STATIC_DIR = Path(__file__).parent.parent / "static"
API_PATH = "/api/v1"
ROUTERS = (assignments_router,)

SHELL = """<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>e2xgrader teacher (spike)</title>
    <script>window.__APP_CONFIG__ = {config};</script>
    <script type="module" src="{prefix}/static/spike.js"></script>
  </head>
  <body><div id="root"></div></body>
</html>
"""


def create_app(backend: Backend, prefix: str = "") -> FastAPI:
    prefix = prefix.rstrip("/")
    app = FastAPI(title="e2xgrader teacher API", version="0.0.0-spike", root_path=prefix)
    app.state.backend = backend
    app.add_exception_handler(APIError, api_error_handler)

    api = APIRouter(prefix=API_PATH, dependencies=[Depends(check_xsrf)])
    for router in ROUTERS:
        api.include_router(router)
    api.include_router(_spike_router)
    app.include_router(api)

    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

    @app.get("/", include_in_schema=False)
    def root() -> RedirectResponse:
        return RedirectResponse(f"{prefix}/app/")

    @app.get("/app/{path:path}", include_in_schema=False, response_class=HTMLResponse)
    def shell(path: str = "") -> HTMLResponse:
        config = {"baseUrl": f"{prefix}/app", "apiUrl": f"{prefix}{API_PATH}"}
        return HTMLResponse(SHELL.format(config=json.dumps(config), prefix=prefix))

    return app


# ── Spike only: what does the proxy forward? ─────────────────────────
_spike_router = APIRouter(prefix="/_spike", include_in_schema=False)


@_spike_router.api_route("/request", methods=["GET", "POST"])
def inspect_request(request: Request) -> dict:
    return {
        "method": request.method,
        "path": request.url.path,
        "root_path": request.scope.get("root_path"),
        "client": request.client and request.client.host,
        "cookies": sorted(request.cookies),
        "headers": {k: v for k, v in request.headers.items() if k.lower() != "cookie"},
    }
