# Spike: FastAPI teacher API behind jupyter-server-proxy

Throwaway. It is never merged. The findings go into
[`docs/teacher-mode.md`](../../docs/teacher-mode.md).

## What it should answer

| # | Question | Result |
|---|---|---|
| 1 | Does Jupyter's login protect the proxied app, and what does the app see of the user? | **Yes.** Unauthenticated requests get a 302 to Jupyter's login and never reach the app. No user identity is forwarded, only Jupyter's cookies; the user is the server owner (`JUPYTERHUB_USER` on a hub). |
| 2 | Does it work under a JupyterHub-style `base_url`? | **Yes**, tested with `/user/test/`, but only with `absolute_url: True` and the prefix as FastAPI's `root_path` (the ASGI convention). With a stripped path (`absolute_url: False`), normal routes work but mounted sub-apps such as `StaticFiles` answer 404. |
| 3 | Does the Unix socket work? | **Yes.** uvicorn listens only on `/tmp/jupyter-server-proxy-…/socket`; there is no TCP listener. |
| 4 | Who checks XSRF: the proxy, or the app? | **The app.** The proxy's `check_xsrf_cookie` is empty ("Defer to proxied apps"). The spike's double-submit check works: 200 with the header, 403 problem+json without it. |
| 5 | Does it work in a browser tab and in a JupyterLab `IFrame` tab? | **Browser tab: yes** (via the launcher entry). JupyterLab tab: not tested, needs a labextension command; nbgrader's formgrader uses the same `IFrame` approach, so this is low risk (M2). |
| 6 | Any trouble with nbgrader in a second process (config, gradebook)? | **None seen.** The process starts in Jupyter's working directory (not `root_dir`), so `nbgrader_config.py` is found when Jupyter is started in the course directory, as usual for nbgrader. |
| 7 | Does the OpenAPI export work without a server or a course? | **Yes.** Paths are prefix-free, the spike route is excluded. |

## Other findings

- **Start-up cost:** the first request after Jupyter starts takes about 1.3 s
  (the proxy starts the process; FastAPI and nbgrader are imported). Warm
  requests take about 10 ms. Acceptable; no need to start the process eagerly.

- **The proxy cuts off requests after 300 s** (`request_timeout=300.0`). A
  long-running action (autograde, feedback) must run as a background job that the
  app polls. This settles Q1 in `docs/teacher-mode.md`.
- **422 validation errors are not problem+json.** FastAPI's default
  `{"detail": [...]}` breaks the frontend contract. Add a handler for
  `RequestValidationError`.
- **Proxied responses have no `frame-ancestors` CSP.** Jupyter's own pages
  send `frame-ancestors 'self'`; the app must set it itself (clickjacking).
- **Error responses are not in the OpenAPI document.** Declare the problem
  model on the routes (`responses=`) so the frontend gets typed errors.
- **Requests authenticated with `Authorization: token` are rejected** by the
  XSRF check. Jupyter exempts them, because browsers cannot forge that header.
  The real check should too, so scripts can use the API.
- **Read-only course:** with the course directory not writable, reads work,
  `actions` turn to `edit: false` / `create: false`, and a write gets a 403
  problem+json with a readable `detail`.
- An unauthenticated API call gets a 302 to an HTML login page, not a 401.
  The frontend's `client.ts` should treat a redirect to the login page as
  "session expired".

## Layout (mirrors e2x-course-hub's `course_service`)

```text
e2x_teacher_spike/
├── errors.py            APIError hierarchy, framework-free
├── contract/            our domain models + backend Protocols (the swap point)
├── backends/nbgrader.py the only module that imports nbgrader
├── loader.py            composition root (entry points in the real package)
├── service/             FastAPI
│   ├── app.py           create_app(): routers, shell, static, error handler
│   ├── common/          dependencies + Annotated aliases, XSRF check
│   ├── actions/         action models + builders
│   └── assignments/     router, schemas, assembler, dependencies
├── static/spike.js      test page (no build step)
└── __main__.py          started by jupyter-server-proxy
```

## Running it

```sh
uv pip install fastapi uvicorn jupyter-server-proxy   # spike only, not in uv.lock

# A throwaway course with one assignment in the gradebook
cd <somewhere outside the repo>
nbgrader quickstart course101 && cd course101
nbgrader db assignment add ps1 --duedate="2027-01-01 12:00:00 UTC"

# Plain Jupyter
jupyter lab --config=<repo>/spikes/fastapi-proxy/jupyter_config.py
# JupyterHub-like base_url
jupyter lab --config=<repo>/spikes/fastapi-proxy/jupyter_config.py --ServerApp.base_url=/user/test/
```

Open `<base_url>e2xgrader-teacher/` (or use the launcher entry) and press the
buttons.

OpenAPI export: `PYTHONPATH=spikes/fastapi-proxy python spikes/fastapi-proxy/export_openapi.py /tmp/openapi.json`
