# Teacher mode: design and plan

This document plans the port of the old e2xgrader teacher mode and of
e2xauthoring into this monorepo. It records the decisions that have been made,
the target architecture and the order in which we build it. Update it when a
decision changes. Do not let the code drift away from it silently.

Frontend conventions are in [`frontend.md`](../dev/frontend.md). This document
only says where they apply and where we deviate from them. The backend follows
the structure of e2x-course-hub's `course_service`.

Which features are active in which mode, and what lives in `core` and is
shared with student mode, is in [`modes.md`](modes.md).

## 1. Goal

One teacher experience in JupyterLab:

- **Notebook authoring** inside JupyterLab. This exists already in
  `packages/teacher/src`.
- **One web app** for everything that used to be nbgrader's formgrader,
  e2xgrader's formgrader pages and e2xauthoring's authoring UI: managing
  assignments and students, grading, feedback, task pools, templates and
  worksheets.

### Non-goals

- No jQuery, Backbone or Jinja page templates. The single exception is the HTML
  shell that boots the app (frontend guide §12).
- No reuse of nbgrader's formgrader UI or of its `/formgrader/api` endpoints
  from the new app.
- No compatibility with classic Notebook or nbclassic.

### How we design each feature

Every milestone starts with a short design note, reviewed before any code is
written, in this order:

1. **Workflow:** what the user wants to do, step by step, and what the UI
   looks like.
2. **API:** the endpoints and models that workflow needs. They are shaped by
   the workflow, not by nbgrader or by how data happens to be stored.
3. **Implementation:** how the backend provides that API. Storage decisions
   are made here, and only when a feature needs them.

The API is the stable part. Backends and storage can change behind it (D13).

## 2. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Authoring moves into `packages/teacher`. | It is teacher-only and shares the app, the backend and the API with grading. |
| D2 | One Vite/React app, `teacher-ui`, for grading and authoring. It follows `frontend.md`. | One look and one codebase instead of three stacks. |
| D3 | The API is a **FastAPI app run as a separate process behind `jupyter-server-proxy`**, listening on a Unix socket. It is the e2xgrader service in `core`, shared by all modes; teacher mode adds the feature `teacher` to it ([`modes.md`](modes.md) MD2, MD3). | FastAPI gives OpenAPI, validation and dependency injection for free, and matches e2x-course-hub. A Jupyter server cannot host an ASGI app directly. Validated by the spike (§10). |
| D4 | API models are Pydantic v2. `openapi.json` is exported by calling the app factory `create_app()`, without a running server or a course. | The router list exists in one place only; the export cannot drift from the routes. |
| D5 | Whether the course is writable is a **fact in `context`** (`course.writable`). Resources whose operations depend on **state** (e.g. nbgrader's assignment workflow) carry an `actions` tree, with `writable` folded in by the server. No resource carries `actions` just to repeat the global flag (changed in M3b, [`teacher-m3b-api-foundation.md`](teacher-m3b-api-foundation.md) §2.2). | The course hub spawns a **read-only grader environment**, in which the course directory is mounted read-only; the UI shows a banner and hides write actions there. One person owns the server, so there are no roles; the actions tree of `frontend.md` §7.3 is only worth it where state decides. Enforcement stays in the backend. |
| D6 | Submissions are rendered **server-side** with core's exporters and shown in a **sandboxed iframe**. | e2x cells render exactly as in feedback. Student HTML and JS cannot run in the grader's session. |
| D7 | The app can be opened as a browser tab **and** in a JupyterLab tab (`IFrame` widget). | Same as nbgrader's formgrader. |
| D8 | Mode = installed package. Installing `e2xgrader_teacher` enables teacher mode. | No `activate` CLI. |
| D9 | `core` switches off nbgrader's own UI (server extensions and labextension plugins) in every mode ([`modes.md`](modes.md) MD1). | There must be exactly one grading UI, and one place that switches nbgrader off. |
| D10 | `teacher-ui` is a `jlpm` workspace member with its own ESLint config from `frontend.md`, and uses the repository's Prettier config. | **Deviations from `frontend.md`**: `jlpm` instead of `npm` (the monorepo is a yarn workspace); the repository's Prettier style instead of Prettier's defaults (one style in the whole repository). Smaller ones are listed in [`teacher-m2-app-scaffold.md`](teacher-m2-app-scaffold.md) §3.3. |
| D11 | The parts of `E2XGraderAPI` that the service needs move into **teacher's backend**, on `core`'s nbgrader plumbing. The rest goes away with `core`'s Tornado APIs (M12). (Changed in M4.) | They are teacher verbs; `core` owns only the nouns and the plumbing ([`modes.md`](modes.md) MD7). |
| D12 | Feature scope (git, presets, worksheet wizard, …) is decided per milestone. | See §7. |
| D13 | **nbgrader access is contained in `backend.py` modules**: `core`'s (`service/backend.py`: config, course, writable check, nbgrader API and gradebook factories) and teacher's (`e2xgrader_teacher/service/backend.py`: teacher's operations, on `core`'s), following [`modes.md`](modes.md) MD7 (changed in M4). Routes get them through FastAPI dependencies and never import nbgrader. A **backend contract** (Python `Protocol`s, our own domain models) and backend selection (entry points) come **when a second implementation exists**: first the planned e2x exchange service, as an exchange contract shared with student mode ([`student-mode.md`](student-mode.md) S5). Course metadata (`context`) comes from the backend, never from config read by the frontend (student-mode S11). (Changed in M3b, [`teacher-m3b-api-foundation.md`](teacher-m3b-api-foundation.md) §3.1.) | A contract layer with only one implementation duplicates the API models and adds a layer nobody uses yet. Containing nbgrader keeps upgrades, its quirks and error mapping in one place and routes testable with a fake. Replacing the whole server side does not need a Python contract: the OpenAPI document is that contract. |
| D14 | `packages/teacher` has **no Tornado server extension and no proxy entry point** of its own. It adds the feature `teacher` to the service in `core` through the `e2xgrader.features` entry point ([`modes.md`](modes.md) MD3). | The API lives in the FastAPI process, which `core` runs for every mode; nothing is left for a Tornado extension to do. |
| D15 | Long-running operations (generate, release, collect, autograde, feedback) run as **background jobs** that the app polls. Jobs are transient: an assignment's state is always read from disk. For now one job runs at a time; the runner can run them in parallel later without changing the API ([`teacher-m5a-jobs.md`](teacher-m5a-jobs.md) §2, M5a). | jupyter-server-proxy cuts off requests after 300 s (spike finding), and autograding a course can take longer. nbgrader's API logs through a shared logger and the gradebook is SQLite, so parallel jobs need more work first. |
| D16 | The grading data API is **generic**: submissions and tasks are exposed as cells (type, metadata, rendered HTML, grade, comment), and the core queries include "one task across all submissions". | New grading views (by us or by others) should need no backend changes. People are creative with views. |
| D17 | Views can be added as **plugins** from other packages: an entry point `e2xgrader_teacher.plugins` (optional FastAPI router + a JS module exporting `mount(element, context)`), plus a **plugin kit**: template, published API types, `AGENTS.md` rules, plugin storage, isolation of failing plugins. | Plugins are written by contributors and by people working with LLM agents. The kit makes the maintainable way the easy way: types catch API drift, the template and rules keep generated code in shape, and good plugins can move upstream unchanged. |
| D18 | **Rubrics** are the first plugin, built on the D17 contract. | Proves the plugin contract and serves as the worked example for plugin authors. |

## 3. Architecture

### 3.1 Package layout

```text
packages/core/e2xgrader_core/   shared by all modes (modes.md §4)
├── errors.py                   APIError hierarchy, framework-free
├── proxy.py                    jupyter-server-proxy entry point "e2xgrader"
└── service/                    FastAPI
    ├── backend.py              nbgrader plumbing shared by all modes (D13, modes MD7)
    ├── app.py                  create_app(): core routes, features, handlers
    ├── __main__.py             started by jupyter-server-proxy
    ├── features.py             loads features from entry points (modes MD3)
    ├── exception_handlers.py
    ├── security.py             XSRF dependency, CSP middleware
    ├── common/                 dependencies + Annotated aliases
    ├── actions/                action models
    └── version/, context/      core's own resources

packages/teacher/
├── src/                        JupyterLab extension: notebook authoring (exists),
│                               commands that open the teacher app (new)
├── e2xgrader_teacher/
│   ├── authoring/              ported e2xauthoring logic (pools, templates, …)
│   ├── errors.py               teacher's verb errors (modes MD7)
│   └── service/                the feature "teacher"
│       ├── __init__.py         `feature`, the entry point target
│       ├── backend.py          teacher's nbgrader operations, on core's plumbing (D13)
│       ├── actions/            action builders
│       └── <resource>/         router, schemas, assembler, dependencies
└── teacher-ui/                 Vite/React app (frontend.md §2 layout)
```

Where `export_openapi.py` and `openapi.json` live (one document for all
features, or one per mode) is decided in M3b.

Per resource the service follows e2x-course-hub:

| File | Job |
|---|---|
| `router.py` | Thin endpoints: call the backend, hand the result to the assembler |
| `schemas.py` | Request and response models (`…Response`, `…Update`) |
| `assembler.py` | Contract model → response, including `actions` |
| `dependencies.py` | Factories and `Annotated` aliases (`…AssemblerDep`, `Loaded…`) |

### 3.2 URLs and the proxy

All URLs are under the Jupyter server's `base_url`, e.g. `/user/<name>/` on
JupyterHub, followed by the proxy name of `core`'s service, `e2xgrader/`
([`modes.md`](modes.md) §4).

| URL | What |
|---|---|
| `…/e2xgrader/teacher/*` | HTML shell of the teacher app (catch-all, so `BrowserRouter` deep links work) |
| `…/e2xgrader/static/teacher/*` | Vite bundle |
| `…/e2xgrader/api/v1/teacher/*` | Teacher API |
| `…/e2xgrader/api/v1/*` | `core`'s endpoints (`version`, `context`) |
| `…/e2xgrader/docs` | Interactive API docs |

The exact paths of the shell and the bundle are settled in M2.

- The proxy **strips the prefix** (`absolute_url: False`), and uvicorn puts it
  back (`--root-path`): it prepends it to the path and sets the ASGI
  `root_path`, which Starlette strips again for routing. This is the ASGI
  convention, and mounted sub-apps such as `StaticFiles` work with it.
  - **Pitfall:** with `absolute_url: True` the prefix is doubled, because
    uvicorn prepends it to a path that already contains it (found in M1). The
    spike used `True` together with FastAPI's `root_path` parameter, which does
    not prepend; that parameter is deprecated now.
- Routes and the OpenAPI paths are prefix-free (`/api/v1/...`).
- The shell injects `window.__APP_CONFIG__`: `baseUrl`, `apiUrl`, and the
  JupyterLab URLs the app links to (opening a notebook, the file browser). No
  URL is hard-coded in the app. This fixes e2xauthoring's hard-coded
  `/nbclassic/` links.
- The proxy starts the process in **Jupyter's working directory**, not its
  `root_dir`. nbgrader finds `nbgrader_config.py` because Jupyter is started in
  the course directory, as is usual for nbgrader.
- The first request after Jupyter starts takes about 1.3 s (process start);
  later requests take about 10 ms.

### 3.3 Mode switching and switching off nbgrader

Both are done by `core` ([`modes.md`](modes.md) MD1–MD3). Teacher mode only
registers its feature.

- **The service:** `core` registers it through the `jupyter_serverproxy_servers`
  entry point, and `e2xgrader_teacher` adds its feature through
  `e2xgrader.features`. Installing the package is enough. Entry points are the
  only reliable way: our hub images set
  `JUPYTER_CONFIG_DIR=/opt/conda/etc/jupyter`, so user config in `~/.jupyter`
  is not read in workspaces (found while testing the spike on the hubs).
- **nbgrader's server extensions:** the core wheel installs a file in
  `etc/jupyter/jupyter_server_config.d/` that sets nbgrader's `formgrader`,
  `assignment_list`, `course_list` and `validate_assignment` server extensions
  to `false`.
  - **Pitfall:** jupyter_server merges the `*.d/*.json` files in alphabetical
    order, and the **later** file wins. `core`'s existing `e2xgrader_core.json`
    sorts before nbgrader's `nbgrader.json`, so the settings cannot go there.
    The file must sort after it, e.g. `nbgrader_disabled_by_e2xgrader.json`,
    with a comment in the docs explaining why.
- **nbgrader's labextension plugins:** `packages/core/package.json` lists them
  under `jupyterlab.disabledExtensions`. JupyterLab honours this for federated
  extensions, so no `page_config` file is needed.
- **Overlap with student mode:** checked in M1's design; see
  [`modes.md`](modes.md) §5.

### 3.4 Inside JupyterLab

The teacher labextension adds commands, together with launcher and menu
entries:

- *Open e2xgrader* in a JupyterLab tab (`IFrame`, like nbgrader's
  `FormgraderWidget`).
- *Open e2xgrader in a new browser tab*.

The proxy's own launcher entry is switched off in favour of these commands.

## 4. API

### 4.1 Conventions

- **Errors:** an `APIError` hierarchy in `errors.py` (`NotFound`, `Conflict`,
  `Forbidden`, …) with `type`, `title`, `status`, `detail` and `extra`, as in
  e2x-course-hub. Backends raise these. `detail` is a sentence a user can read.
- **Exception handlers:** `APIError` → `application/problem+json`. FastAPI's
  `RequestValidationError` (422) must be turned into problem+json as well; its
  default `{"detail": [...]}` breaks the contract (spike finding).
- **Errors in the OpenAPI document:** routes declare the problem model in
  `responses=`, so the frontend gets typed errors.
- **Authentication:** done by Jupyter. An unauthenticated request gets a 302
  to the HTML login page and never reaches the app. The frontend's `client.ts`
  treats a redirect to the login page as "session expired".
- **XSRF:** jupyter-server-proxy does **not** check it ("defer to proxied
  apps"). A router-level dependency does a double-submit check: the `_xsrf`
  cookie must match the `X-CSRFToken` (or `X-XSRFToken`) header on unsafe
  methods. Requests with an `Authorization: token` header are exempt, as in
  Jupyter, because browsers cannot forge that header.
- **Framing:** proxied responses do not get Jupyter's CSP. A middleware sets
  `Content-Security-Policy: frame-ancestors 'self'` on every response.
- **Blocking code:** endpoints that call the backend are plain `def`, so
  FastAPI runs them in its thread pool and nbgrader does not block the event
  loop.
- **Actions:** builders compute the `actions` tree from the `Course` (for now:
  write actions follow `course.writable`). The backend enforces the same rule
  and raises `Forbidden`.
- **Background jobs (D15):** a long-running action is `POST
  …/assignments/{id}/autograde` (etc.), which answers `202` with a job. The app
  polls `GET …/jobs` while a job is queued or running, so it also finds jobs
  started before a reload; `GET …/jobs/{id}` adds the log. Jobs live in memory
  in the FastAPI process, the latest per assignment and action; one job per
  assignment and action at a time (M5a, [`teacher-m5a-jobs.md`](teacher-m5a-jobs.md) §3).

### 4.2 Resources (first draft, refined per milestone)

| Resource | Operations |
|---|---|
| `context` | Course (`id`, `title`, `writable`), versions of e2xgrader and the backend (core, M3b) |
| `assignments` | List, create, update (due date), delete (drafts without submissions); M4, [`teacher-m4-assignments.md`](teacher-m4-assignments.md) §2 |
| `assignments/{id}/…` | generate, release, unrelease, collect, autograde, generate feedback (with `hide_cells`), release feedback → jobs |
| `jobs`, `jobs/{id}` | List of the latest jobs (status); one job with its log and error; M5a, [`teacher-m5a-jobs.md`](teacher-m5a-jobs.md) §3 |
| `assignments/{id}/submissions` | List, with scores |
| `students` | List, create, update, delete |
| `gradebook` | Scores per assignment, per notebook and per task |
| `submissions/{id}` | Rendered cells, grades, comments, annotations; update a grade, comment or annotation |
| `exports/grades` | CSV download |
| `pools`, `pools/{pool}/tasks` | Create, copy, rename, delete |
| `templates` | Create, copy, rename, delete, variables |
| `assignments/{id}/worksheets` | Generate, list, delete |

## 5. Grading view rendering (D6)

- The backend converts a submission with core's exporters (`E2xGraderExporter`
  and its templates) into HTML.
- The app shows it in `<iframe sandbox srcdoc=…>` **without**
  `allow-same-origin`. Student content cannot read cookies or call the API.
- The grading controls (score, comment, annotation) are React components
  outside the iframe.
- **Open (decided in M8):** one iframe per cell with automatic height, or one
  iframe per notebook with the controls in a side panel and `postMessage`
  between them.

### 5.1 Rubrics (D18): agreed requirements

The workflow and API are designed in the M8b design note. Already decided:

- A rubric belongs to a task and is a list of criteria. Each criterion is
  **binary** (fulfilled / not fulfilled) or **ternary** (fulfilled / partly /
  not fulfilled) and is worth **points or a percentage of the task's points**.
- Rubrics can be defined **while authoring** (as a starting point) and
  **adapted while grading**. Experience says they change once real answers
  come in. A change applies to **all submissions** of that task.
- The resulting score is the task's manual score, so totals, the gradebook and
  exports keep working.
- Students see the rubric results in their **feedback**.
- Storage is decided when the rubrics backend is built (it may be an e2x-owned
  store next to the gradebook; nbgrader's gradebook has no place for it).

## 6. Build and CI

- `teacher-ui` scripts follow `frontend.md` §3, run with `jlpm`. Vite writes to
  `e2xgrader_teacher/service/static/teacher-ui/` with fixed file names.
- `export:openapi` runs `scripts/export_openapi.py` with the repo's Python
  environment; `check:api-types` fails CI when `openapi.json` or
  `schema.d.ts` is out of date.
- `packages/teacher`'s `build` and `build:prod` also build `teacher-ui`, so
  `hatch-jupyter-builder` produces both bundles in one `pip install`.
- The root ESLint only lints `packages/*/src`. `teacher-ui` has its own
  `eslint.config.js`, as in the guide.
- New Python dependencies of `e2xgrader_core`: `fastapi`, `uvicorn`,
  `jupyter-server-proxy` (and `pydantic`, through FastAPI). Teacher gets them
  through `core`.

## 7. Feature inventory

| Area | Old source | Plan |
|---|---|---|
| Manage assignments | nbgrader formgrader | M4, M5 |
| Manage students | nbgrader formgrader | M6 |
| Gradebook (assignment, notebook, task views) | e2xgrader formgrader | M7 |
| CSV grade export | e2xgrader API | M7 |
| Grading view, annotations, navigation | e2xgrader formgrader | M8 |
| Plugin contract and kit | new | M8a |
| Rubrics | new | M8b |
| Feedback with hidden cells | e2xgrader API | M5 |
| Task pools and tasks | e2xauthoring | M9 |
| Git for pools (status, diff, commit, author) | e2xauthoring | decide in M9 |
| Templates | e2xauthoring | M10 |
| Worksheet wizard | e2xauthoring | M11; decide scope then |
| Presets (task/template menubars) | e2xgrader nbextension + e2xauthoring | decide when porting the notebook menus |
| Shared materials, assignment list | e2xgrader | student mode, see [`student-mode.md`](student-mode.md) |
| Validation | nbgrader | deferred in all modes ([`modes.md`](modes.md) §2) |

## 8. Milestones

Each milestone is one PR made of small commits. A milestone starts only when the
previous one is merged.

| # | Milestone | Done when |
|---|---|---|
| M0 | This document and `frontend.md` committed | Merged |
| M1 | Mode wiring in `core` ([`modes.md`](modes.md)): the service with `version`, its proxy entry point, feature loading from entry points, nbgrader's UI switched off | A fresh install of `teacher` shows no nbgrader UI, and `…/e2xgrader/api/v1/version` answers |
| M2 | App scaffold: `teacher-ui` per the `frontend.md` checklist, shell, static files, build integration, CI, JupyterLab commands | The empty app opens in a JupyterLab tab and in a browser tab, also under a JupyterHub `base_url` |
| M3a | Service errors and security in `core` ([`teacher-m3a-service-errors-security.md`](teacher-m3a-service-errors-security.md)): errors and problem+json handlers (incl. 422), problem schemas in the OpenAPI document, XSRF check, `frame-ancestors` CSP | Every API error is a typed problem; unsafe requests without XSRF token get a 403; other sites cannot frame the service |
| M3b | API foundation ([`teacher-m3b-api-foundation.md`](teacher-m3b-api-foundation.md)): `NbgraderBackend` skeleton (nbgrader access in one module), `context` (course with `writable`, versions), OpenAPI export per app and generated types, `client.ts` with session-expiry banner, TanStack Query | `check:api-types` passes in CI; the app shows the course, the versions and a read-only banner from `context` |
| M4 | Assignments ([`teacher-m4-assignments.md`](teacher-m4-assignments.md)), a minimal prototype: list, create, due date, delete of drafts; app structure decided later with users | Usable end to end |
| M5a | Background jobs ([`teacher-m5a-jobs.md`](teacher-m5a-jobs.md)): job runner, `jobs` API, polling in the app; *Generate* as the first job | An assignment can be generated from the app; its job and log survive a page reload |
| M5b | Assignment workflow on the jobs of M5a: release, unrelease, collect, autograde, feedback | Usable end to end, including runs longer than 5 minutes |
| M6 | Students | Usable end to end |
| M7 | Gradebook views and CSV export | Usable end to end |
| M8 | Grading view (D6, §5) | A submission can be graded and annotated |
| M8a | Plugin contract and kit (D17): entry point, `mount()` contract, plugin storage, template with `AGENTS.md`, published API types | An example plugin created from the template runs in the app |
| M8b | Rubrics as the first plugin (D18, §5.1) | Rubrics can be defined, adapted while grading, and appear in feedback |
| M9 | Task pools and tasks (decide on git) | Usable end to end |
| M10 | Templates | Usable end to end |
| M11 | Worksheets | Usable end to end |
| M12 | Clean-up: remove `core`'s Tornado APIs that the service has replaced ([`modes.md`](modes.md) MD6), user docs | Merged |

## 9. Open questions

- **Q2** Rendering layout in the grading view (§5).
- **Q3** Git, presets and worksheet scope (§7).
(Q1, long-running operations, is settled by D15. Q4, `core`'s Tornado APIs, is
settled by [`modes.md`](modes.md) MD6.)

## 10. Spike: FastAPI behind jupyter-server-proxy

The throwaway prototype is on the branch `spike/fastapi-proxy`
(`spikes/fastapi-proxy/README.md`). It used the layout in §3.1 with one
`assignments` resource on top of nbgrader. Results:

| Question | Result |
|---|---|
| Does Jupyter's login protect the app? | Yes. Unauthenticated requests get a 302 to the login page. No user identity is forwarded; the user is the server owner. |
| JupyterHub-style `base_url`? | Yes, with `absolute_url: True` and `root_path` (§3.2). |
| Unix socket? | Yes; no TCP listener. |
| Who checks XSRF? | The app (§4.1). |
| Browser tab / JupyterLab tab? | Browser tab works. JupyterLab tab not tested; same `IFrame` approach as nbgrader (M2). |
| nbgrader in a second process? | No problems; config found via the working directory. |
| OpenAPI export without server or course? | Yes. |
| Read-only course directory? | Reads work, `actions` turn to `false`, writes get a 403 problem response. |
| Start-up cost? | About 1.3 s for the first request, about 10 ms afterwards. |
| Real JupyterHub deployments? | Yes, on two of our hubs, including one under a sub-path with several prefix segments (`/jupyterhub/uebung/user/<name>/`). The URL works with and without the trailing slash; nothing unusual arrives through the hubs' proxies. |

Gaps the spike found: problem+json for 422, the `frame-ancestors` CSP, errors
in the OpenAPI document and exempting token-authenticated requests from the
XSRF check (all M3a); session-expiry handling in the frontend (M3b).
