"""Serving a feature's web app (docs/design/teacher-m2-app-scaffold.md §2).

Per feature with an app:

- ``/<name>/`` and everything below: the HTML shell. The app routes on the
  client (``BrowserRouter``), so deep links and reloads must get the shell too.
- ``/<name>``: redirect to ``/<name>/``.
- ``/static/<name>/``: the built bundle.

All URLs in the shell start with the request's ``root_path``, the public
prefix that uvicorn sets (see app.py), so the app is built without knowing
where it is deployed.
"""

import logging
import os

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.responses import Response

from .features import AppBundle
from .shell import render_shell

log = logging.getLogger(__name__)


class RevalidatedStaticFiles(StaticFiles):
    """Static files that the browser revalidates before every use.

    The bundle has fixed, unhashed file names (frontend.md §3). Without
    revalidation a browser could keep running an old bundle after an update.
    An unchanged file costs a 304.

    A missing directory (no frontend build yet) answers 404 instead of
    Starlette's 500, and a bundle built later is served without a restart.
    """

    def file_response(self, *args, **kwargs) -> Response:
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = "no-cache"
        return response

    async def check_config(self) -> None:
        if self.directory is not None and not os.path.isdir(self.directory):
            return
        await super().check_config()


def mount_feature_app(app: FastAPI, name: str, bundle: AppBundle, api_prefix: str) -> None:
    if not bundle.directory.is_dir():
        log.warning("The app of feature %r is not built: %s does not exist", name, bundle.directory)

    app.mount(
        f"/static/{name}",
        RevalidatedStaticFiles(directory=bundle.directory, check_dir=False),
        name=f"static-{name}",
    )

    def shell(request: Request) -> HTMLResponse:
        root = request.scope.get("root_path", "")
        page = render_shell(
            title=bundle.title,
            static_url=f"{root}/static/{name}",
            config={"baseUrl": f"{root}/{name}", "apiUrl": f"{root}{api_prefix}"},
        )
        return HTMLResponse(page)

    def redirect_to_shell() -> RedirectResponse:
        # Relative on purpose: jupyter-server-proxy prepends its prefix to every
        # Location that starts with "/", which would double the root_path. The
        # browser resolves "<name>/" against ".../<name>" to ".../<name>/".
        return RedirectResponse(f"{name}/")

    app.add_api_route(f"/{name}/{{path:path}}", shell, methods=["GET"], include_in_schema=False)
    app.add_api_route(f"/{name}", redirect_to_shell, methods=["GET"], include_in_schema=False)
