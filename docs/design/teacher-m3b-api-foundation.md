# M3b: API foundation

Design note for milestone M3b of [`teacher-mode.md`](teacher-mode.md) (§8),
building on M3a ([`teacher-m3a-service-errors-security.md`](teacher-m3a-service-errors-security.md)).
Status: **draft, under review**.

**Done when:** `check:api-types` passes in CI, and the app shows the course,
the versions and, in a read-only course, a read-only badge, all from `context`.

M3b connects the app to the service for the first time. It adds the backend
contract with an nbgrader skeleton, core's `context` endpoint, the OpenAPI
export with generated TypeScript types, and the app's API layer with TanStack
Query. It also adds an integration test through the real jupyter-server-proxy,
because `TestClient` missed the redirect bug in M2.

## 1. Workflow

**Who:** a teacher who opens the app (launcher, menu or browser tab).

App-wide state lives in a slim **top bar** above every page; pages keep their
own headers (`frontend.md` §8.2). The layout is provisional: it will change
once we have talked to users.

1. While the context loads, the bar shows *e2xgrader*.
2. Then the bar shows the **course** (for now its id, *e2xgrader ·
   TestCourse-WS25*), and a small footer shows the **versions** (*e2xgrader
   0.1.0 · nbgrader 0.9.5*).
3. In a **read-only course** (the course hub's grader environment, where the
   course directory is mounted read-only) the bar shows a *Read-only* badge;
   its tooltip says: *This course is read-only. You can look at everything,
   but not change anything.*
4. If **no course is configured** (`nbgrader_config.py` sets no
   `course_id`), the bar shows the problem's `detail` instead of the course:
   *No course is configured. Set c.CourseDirectory.course_id in
   nbgrader_config.py.*
5. If the **Jupyter session has expired**, the bar shows a *Session expired*
   badge with a button *Log in again*. The button reloads JupyterLab (or the
   browser tab), and Jupyter shows its login page. Nothing reloads by itself,
   so no input is lost without warning. Inside JupyterLab this needs the
   IFrame's `allow-top-navigation-by-user-activation` sandbox flag.

Errors from an action (M4 on) stay next to that action (`frontend.md` §10).

## 2. API

### 2.1 `GET /api/v1/context` (core)

Core's endpoint, shared by every mode (student-mode S1).

```json
{
  "course": { "id": "TestCourse-WS25", "title": "TestCourse-WS25", "writable": true },
  "versions": { "e2xgrader": "0.1.0", "backend": { "name": "nbgrader", "version": "0.9.5" } }
}
```

- `course.title` is the course id for now; a real title can come later (e.g.
  from the course hub).
- `course.writable` is false when the course directory is not writable.
- **No `actions` in `context`** (§2.2).
- If no course is configured: `503`, `urn:e2xgrader:course-not-configured`,
  with the `detail` from §1.

### 2.2 `actions`: decided in M3b

The actions tree in `frontend.md` §7.3 comes from the course hub, where many
people with different roles share a course. Here one person owns the Jupyter
server, and only two things limit them:

1. **Global:** the course directory is read-only. No write works anywhere.
   This is a **fact**, `context.course.writable`, and it drives the read-only badge.
2. **Per resource, by state:** nbgrader's workflow (e.g. release only after
   generate, collect only after release). Resources whose operations depend on
   state carry an **`actions`** tree, and the server folds `writable` into it.
   The first ones come in M4/M5.

So no resource carries an `actions` tree just to repeat the global flag.
**teacher-mode D5 changes accordingly.**

## 3. Implementation

### 3.1 `core`: the nbgrader backend

**No contract layer yet** (decided in M3b, changes D13). A backend contract
(Protocols plus our own domain models) only pays off with a second
implementation. Replacing the whole server side does not need one: the
OpenAPI document already is that contract. So nbgrader access is **contained
in one module** instead:

| File | Content |
|---|---|
| `service/backend.py` | `NbgraderBackend` with `course()` and `info()`; the models it returns, `Course(id, title, writable)` and `BackendInfo(name, version)`, which the API uses directly; reads `nbgrader_config.py` from the working directory (as in the spike). The only module of the service that imports nbgrader. |
| `errors.py` | `CourseNotConfigured(hint)` (503, `urn:e2xgrader:course-not-configured`); the backend supplies the hint, so `errors.py` knows nothing about nbgrader |

- Containing nbgrader still gives one place for upgrades, nbgrader's quirks
  and turning its failures into our errors. Routes get the backend through a
  FastAPI dependency, so tests use a fake.
- **The contract comes with a second implementation**, e.g. when the e2x
  exchange service replaces nbgrader's exchange (student mode). There is no
  backend selection (entry points, setting) until then either.
- **Created lazily, once:** the backend is created on the first request that
  needs it, not at start-up. A broken `nbgrader_config.py` then gives problem
  responses, and the service (with `version`) still starts.
- **Blocking code:** routes that call the backend are plain `def`, so FastAPI
  runs them in its thread pool (teacher-mode §4.1).

### 3.2 `core`: the `context` resource

`service/context/` with `router.py` and `schemas.py`. `ContextResponse`
embeds the backend's `Course` and `BackendInfo` directly (no second set of
models, no `assembler.py`). `service/backend.py` also has `get_backend` (the
lazily created, cached `NbgraderBackend`) and the alias
`BackendDep = Annotated[NbgraderBackend, Depends(get_backend)]`; tests
replace the backend through `app.dependency_overrides`.

### 3.3 OpenAPI export and generated types

**What the types are for** (openapi-typescript is new in this repo):
`openapi-typescript` reads the service's OpenAPI document (`openapi.json`)
and writes `src/api/schema.d.ts`: TypeScript types for every schema, e.g.
`components["schemas"]["ContextResponse"]`. The app uses only these types for
API data (`frontend.md` §5.1). Both files are committed, and CI regenerates
them and fails if they differ, so a backend change without new types cannot
be merged unnoticed.

- **Export:** `python -m e2xgrader_core.service.export_openapi
  teacher=e2xgrader_teacher.service:feature --output openapi.json`. It builds
  `create_app()` with exactly the features given (no entry-point scan), so the
  document contains core plus teacher, nothing else that happens to be
  installed. No server, no course and no backend are needed. The JSON is
  written with sorted keys and a trailing newline for stable diffs.
- **One document per app:** `packages/teacher/teacher-ui/openapi.json`.
  Student's app will get its own.
- **`teacher-ui` scripts:** `export:openapi`, `generate:api-types`
  (export, then `openapi-typescript openapi.json -o src/api/schema.d.ts`),
  `check:api-types` (generate, then `git diff --exit-code` on both files).
  They call `python` from the active environment (`.venv`).
- `openapi.json` and `schema.d.ts` go into `.prettierignore`: generated files
  are never reformatted.
- **CI:** a step that sets up core and teacher (`uv sync --package
  e2xgrader_teacher --locked`, without the JS build) and runs
  `check:api-types`.

### 3.4 `teacher-ui`: API layer (`frontend.md` §5–6)

- `src/api/http.ts`: `urlJoin`, `getCookie`.
- `src/api/client.ts`: `requests.get/post/…`, `ApiError` with the problem
  attached, `X-CSRFToken` from the `_xsrf` cookie.
- **Session expiry:** requests use `redirect: "manual"`. Jupyter answers an
  expired session itself, never with a problem: a `GET` is redirected to its
  login page, which arrives as an `opaqueredirect` response; other methods get
  a 401/403 HTML page. `client.ts` throws `SessionExpiredError` for both. The
  service's own 401/403 responses are problems and stay `ApiError`s.
- `src/api/types.ts`, `src/api/context.ts` (`contextAPI.fetchContext`).
- **TanStack Query:** `src/queryClient.ts`; no retries for
  `SessionExpiredError` and 4xx problems. `src/hooks/context/` with
  `keys.ts` and `useCourseContext()` (not `useContext`, which is React's).
  The query client's error callbacks set a "session expired" flag that the
  top bar reads (`useSessionExpired()`).
- Aliases `@api` and `@hooks` are added with their folders.

### 3.5 `teacher-ui`: the UI

- `components/layout/`: `AppLayout` (top bar, page, footer), `TopBar` (course,
  read-only badge, no-course detail, session expiry; §1) and `Footer`
  (versions).
- *Log in again* calls `window.top.location.reload()`, which also reloads
  JupyterLab when the app runs in its tab (same origin, sandbox flag in §1).
- `src/lib/errorMessage.ts`: `getErrorMessage` (`frontend.md` §5.4).
- No UI primitives yet (`frontend.md` §9.3): the layout is provisional, so
  they come with the first pages that need them (M4).

### 3.6 Integration test through the real proxy (`core`)

With `pytest-jupyter` (already a test dependency): a Jupyter server with
`base_url=/user/test/` and jupyter-server-proxy, so requests go the real way
(proxy, Unix socket, uvicorn with `--root-path`):

- `…/e2xgrader/api/v1/version` answers 200;
- an unknown API path gives a 404 problem with the CSP header;
- **with teacher installed** (skipped otherwise): `…/e2xgrader/teacher`
  redirects to exactly `…/e2xgrader/teacher/` (the M2 bug; the test compares
  the whole path, because the doubled URL ends the same way), and the shell's
  `baseUrl` and `apiUrl` contain `/user/test/`.

The XSRF check through the proxy waits for M4 (found while implementing):
core has no `POST` route yet, and FastAPI matches the route before it runs
the XSRF dependency, so a `POST` gives 405, not 403. The unit tests cover the
check itself.

It starts a real service process (about 1–2 s), so it is marked
`integration`. CI runs it in the step from §3.3, where teacher is installed.

### 3.7 Tests

- `core`: `NbgraderBackend` against a temporary course directory (course id,
  writable and read-only, missing course id); `context` with a fake backend
  (shape, 503 problem); the export (only the given features, stable output);
  §3.6.
- `teacher-ui`: type check and build in CI, and `check:api-types`.
- **Manually:** the workflow in §1, including a read-only course
  (`chmod -w` on the course directory) and an expired session (delete the
  login cookie).

### 3.8 Commits

1. This design note; teacher-mode D5, D13 and §4.2, and student-mode's
   `context` row updated.
2. `core`: `NbgraderBackend` (no contract layer, §3.1), with tests.
3. `core`: `context` endpoint, with tests.
4. `core`: OpenAPI export, with tests.
5. `core`: integration test through the proxy.
6. `teacher-ui`: generated types (`openapi-typescript`, scripts, committed
   files) and the CI step.
7. `teacher-ui`: `http.ts`, `client.ts` with session expiry, `contextAPI`.
8. `teacher-ui`: TanStack Query and `useCourseContext`.
9. `teacher-ui`: top bar and footer.
10. Docs: CONTRIBUTING (regenerating the types).

## 4. To review

- **`actions` only where state matters** (§2.2), not on every resource:
  changes D5.
- **No contract layer and no backend selection yet** (§3.1): nbgrader access
  is contained in one module; D13 changed.
- **503 for a missing course id** (§2.1): the service works, but has nothing
  to serve until the course is configured.
- **Backend info in `versions`** as `{name, version}` instead of a fixed
  `nbgrader` key, so a later backend fits without a schema change.
- **Proxy test with teacher only in the teacher CI step** (§3.6).
