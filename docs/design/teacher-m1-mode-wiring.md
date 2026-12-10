# M1: Mode wiring

Design note for milestone M1 of [`teacher-mode.md`](teacher-mode.md) (§8),
following [`modes.md`](modes.md). Status: **draft, under review**.

**Done when:** a fresh install of `teacher` shows no nbgrader UI, and
`…/e2xgrader/api/v1/version` answers.

M1 is plumbing, and all of it is in `core`: the shared service starts behind
the proxy, it can load features from installed packages, and nbgrader's own UI
is switched off in every mode. No feature and no user interface yet; teacher
adds its feature from M2 on, student from S-M1 on.

## 1. Workflow

**Who:** the person who builds a hub image or a dev environment.

1. Install a mode, e.g. `pip install e2xgrader_teacher` (pulls in `core`).
2. Start JupyterLab in an nbgrader course directory.
3. JupyterLab shows **no nbgrader UI**: no *nbgrader* menu, no Formgrader, no
   Assignment List, no Course List, no *Create Assignment* sidebar and no
   *Validate* button. nbgrader's pages (e.g. `{base_url}formgrader`) answer 404.
4. Everything of our own is unchanged: e2x cells, authoring in the notebook
   (teacher), the submit command and shared materials (student). Student
   submissions still go through `core`'s Tornado routes until S-M3.
5. `{base_url}e2xgrader/api/v1/version` returns the version;
   `{base_url}e2xgrader/docs` shows the API docs.

There is no launcher or menu entry for the service in M1; it is reached by URL
only.

## 2. API

| Method | Path | Response |
|---|---|---|
| `GET` | `/api/v1/version` | `{"version": "<e2xgrader_core version>"}` |

- It proves that the process starts and that routing under the prefix works.
- It is useful later for showing the version in the UI and for support. It may
  move into `context` in M3.
- FastAPI's `/docs` and `/openapi.json` come with the app. The OpenAPI export
  and generated types are M3.

## 3. Implementation

All in `packages/core`. Code is taken from the spike (branch
`spike/fastapi-proxy`) where it fits. Errors, contracts, backends and the
loader come in M3.

### 3.1 The service

| File | Content |
|---|---|
| `e2xgrader_core/service/app.py` | `create_app(features) -> FastAPI`: `core`'s router at `/api/v1`, each feature's router at `/api/v1/<name>`. The app does not know its public prefix. |
| `e2xgrader_core/service/version/router.py` | `GET /version` |
| `e2xgrader_core/service/features.py` | `Feature` and `load_features()` (§3.2) |
| `e2xgrader_core/service/__main__.py` | Parses `--uds` and `--root-path`, calls `load_features()` and `create_app()`, runs uvicorn with the prefix as its `root_path` (FastAPI's own `root_path` parameter is deprecated) |

New dependencies of `e2xgrader_core`: `fastapi>=0.165`, `uvicorn>=0.56` and
`jupyter-server-proxy>=4.6`, the versions the spike ran with. `httpx` joins the
`test` extra, for FastAPI's `TestClient`.

### 3.2 Features

A package adds a feature with an entry point; its name is the feature's name
and its URL segment (modes MD3, MD4):

```toml
[project.entry-points."e2xgrader.features"]
teacher = "e2xgrader_teacher.service:feature"
```

The target is a `Feature`, a frozen dataclass from `core` with one field for
now, `router: APIRouter`. M2 adds fields for a UI bundle. A dataclass instead of
a bare router keeps the entry point stable when fields are added.

`load_features()` reads the group with `importlib.metadata.entry_points`. A
feature that fails to import, or is not a `Feature`, is **logged with its
traceback and skipped**, so one broken package cannot take down the service
for the others (the same idea as plugin isolation, teacher D17).

Added after M3a (`fix/harden-feature-loading`): a feature whose name is not
URL-safe (`^[a-z][a-z0-9_-]*$`) is skipped too, because the name is a URL
segment in `/api/v1/<name>/`, `/<name>/` and `/static/<name>/`. `Feature` and
`AppBundle` check their fields when they are created (`router` is an
`APIRouter`, `app` an `AppBundle` or `None`, `directory` a `Path`, `title` a
non-empty string). An invalid feature therefore fails while its package is
imported and is skipped like any other failing load, instead of crashing
`create_app()` for all features. Entry points are sorted by name and target
(`pkg.module:feature`): if two packages register the same name, the first in
that order wins on every machine, and the other is logged with the winner's
target.

`create_app()` takes the features as an argument, so tests pass their own and
never depend on what is installed.

### 3.3 The proxy entry point

`e2xgrader_core/proxy.py` returns the server-proxy settings and is registered
in `core`'s `pyproject.toml`:

```toml
[project.entry-points.jupyter_serverproxy_servers]
e2xgrader = "e2xgrader_core.proxy:setup_e2xgrader"
```

Settings, as validated by the spike:

| Setting | Value | Why |
|---|---|---|
| `command` | `[sys.executable, "-m", "e2xgrader_core.service", "--uds", "{unix_socket}", "--root-path", "{base_url}e2xgrader"]` | Same Python as Jupyter |
| `unix_socket` | `True` | Other users on a shared machine cannot reach the service without going through Jupyter |
| `absolute_url` | `False` | The proxy strips the prefix and uvicorn puts it back (ASGI convention). With `True` the prefix is doubled, because uvicorn prepends `--root-path` (found while testing M1) |
| `timeout` | `30` | Seconds to wait for the process to start |
| `launcher_entry` | `{"enabled": False}` | Modes add their own commands (teacher-mode §3.4) |

**Name collision with `core`'s old routes.** The proxy claims
`{base_url}e2xgrader/(.*)`; jupyter-server-proxy 4.6.1 registers exactly that,
plus the bare name, which adds the slash. `core`'s old Tornado routes already
use this prefix: `e2xgrader/api/course-info`, `e2xgrader/api/shared-materials`
and `e2xgrader/static/shared-materials/<n>/…`. Which handler answers would
depend on load order. They move to **`e2xgrader-legacy/`**, otherwise
unchanged, until the service replaces them: shared materials as a student
feature, course info by `context` (M3). In the frontend only
`SharedMaterialsAPI.ts` uses them.

### 3.4 Switching off nbgrader's server extensions

A new file, `packages/core/jupyter-config/server-config/nbgrader_disabled_by_e2xgrader.json`.
The folder is already installed to `etc/jupyter/jupyter_server_config.d/`, so
the build needs no change.

```json
{
  "ServerApp": {
    "jpserver_extensions": {
      "nbgrader.server_extensions.formgrader": false,
      "nbgrader.server_extensions.assignment_list": false,
      "nbgrader.server_extensions.course_list": false,
      "nbgrader.server_extensions.validate_assignment": false
    }
  }
}
```

The name must sort **after** `nbgrader.json`, because the later file wins
(teacher-mode §3.3). A test checks this, so a rename cannot break it silently.

`core`'s own routes (`{base_url}assignments`, …) then are the only ones; this
ends the collision described in modes §5.

### 3.5 Switching off nbgrader's labextension plugins

All six plugins of `@jupyter/nbgrader` 0.9.6 go into
`jupyterlab.disabledExtensions` in `packages/core/package.json`:

```text
@jupyter/nbgrader:formgrader
@jupyter/nbgrader:assignment-list
@jupyter/nbgrader:course-list
@jupyter/nbgrader:create-assignment
@jupyter/nbgrader:validate-assignment
@jupyter/nbgrader:menu
```

`packages/student/package.json` lists three of them today; they are removed
there, so the list exists in one place. The list was read from nbgrader's
bundle and has to be checked again when nbgrader is upgraded.

### 3.6 Tests

In `e2xgrader_core/tests/`:

- `create_app([])`: `GET /api/v1/version` returns 200 and the package version.
- `create_app()` with a test feature: its routes answer under
  `/api/v1/<name>/`.
- `load_features()` with faked entry points: a good feature is loaded; a
  failing one and a wrong type are skipped and logged.
- The proxy settings: command, `unix_socket`, `absolute_url`, launcher off.
- The config file: all four extensions `false`, and its name sorts after
  `nbgrader.json`.

Manually, in a fresh environment and on a dev hub: steps 3 to 5 of the
workflow, with `teacher` and with `student` installed.

### 3.7 Commits

1. This design note.
2. Dependencies and the service with the version endpoint, with tests.
3. Feature loading, with tests.
4. `core`'s old Tornado routes moved to `e2xgrader-legacy/` (§3.3).
5. Proxy entry point, with tests.
6. Config file that switches off nbgrader's server extensions, with its test.
7. nbgrader's labextension plugins disabled in `core`, removed from `student`.

## 4. To review

- **Broken features are skipped, not fatal** (§3.2). The alternative is to let
  the service fail to start, which is louder for developers but takes `core`'s
  endpoints down too.
- **No feature is registered in M1.** Feature loading is tested with test
  features only; teacher registers its feature in M2, when it has something to
  serve.
