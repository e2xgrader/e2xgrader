# M3a: Service errors and security

Design note for milestone M3a of [`teacher-mode.md`](teacher-mode.md) (§8),
building on M2 ([`teacher-m2-app-scaffold.md`](teacher-m2-app-scaffold.md)).
Status: **draft, under review**.

**Done when:** every error of the service's API is `application/problem+json`
and typed in the OpenAPI document, unsafe requests without a valid XSRF token
are refused, and no other site can frame the service's pages.

M3 is split in two PRs. **M3a** (this note) hardens the service in `core`: errors,
XSRF and framing. Everything is in `core`, so student mode gets it as well.
**M3b** builds on it: the backend contract, `context`, the OpenAPI export with
generated types, and the app's API layer.

The spike (`spike/fastapi-proxy`, teacher-mode §10) already had the error
classes, a problem+json handler and the XSRF check. M3a takes them over and
closes the gaps the spike found.

## 1. Workflow

M3a adds nothing a teacher sees. Its users are the app (from M3b on) and
scripts that call the API.

1. **Every error is a problem.** Whatever goes wrong, the answer is
   `application/problem+json` with `type`, `title`, `status` and `detail`.
   The `detail` is a sentence the app can show as it is. This includes
   unknown URLs, invalid input (422, with the list of invalid fields) and
   unexpected failures (500, with a generic `detail`; the traceback is only
   in Jupyter's log).
2. **Writes need the XSRF token.** A `POST`, `PUT`, `PATCH` or `DELETE` from
   the browser must send Jupyter's `_xsrf` cookie value in the `X-XSRFToken`
   (or `X-CSRFToken`) header. Without it the answer is a 403 problem
   `urn:e2xgrader:xsrf-token-invalid`: *The request has no valid XSRF token.
   Reload the page and try again.*
3. **Scripts** that send `Authorization: token <token>` need no XSRF token,
   as in Jupyter.
4. **Framing:** the app opens in a JupyterLab tab as before (same origin).
   Other sites cannot frame the service's pages.

## 2. API

### 2.1 Problem details (RFC 9457)

```json
{
  "type": "urn:e2xgrader:assignment-not-found",
  "title": "Assignment not found",
  "status": 404,
  "detail": "There is no assignment 'ps1'.",
  "assignment_id": "ps1"
}
```

A 422 adds the invalid fields:

```json
{
  "type": "urn:e2xgrader:invalid-request",
  "title": "Invalid request",
  "status": 422,
  "detail": "The request contains invalid values.",
  "errors": [
    { "loc": ["body", "due_date"], "msg": "Input should be a valid datetime", "type": "datetime_from_date_parsing" }
  ]
}
```

| Source | `type` | Status | `detail` |
|---|---|---|---|
| Specific `APIError` subclass raised by a backend or route | its own, e.g. `urn:e2xgrader:assignment-not-found` | the class's status | built by its constructor |
| FastAPI/Starlette `HTTPException` (unknown URL, method not allowed) | `about:blank` | its status | its `detail` |
| `RequestValidationError` | `urn:e2xgrader:invalid-request` | 422 | *The request contains invalid values.*, plus `errors` |
| Any other exception | `urn:e2xgrader:internal-error` | 500 | *Something went wrong on the server. The details are in the Jupyter log.* |

**Error classes** (framework-free, in `e2xgrader_core/errors.py`), as in
e2x-course-hub:

- Every error that code raises is a **specific class** with its own `type_uri`
  (`urn:e2xgrader:<kebab-name>`), a `title`, and a constructor that takes the
  ids and builds the `detail` (e.g. `AssignmentNotFound(assignment_id)`). The
  app tells problems apart by `type`, never by `detail`.
- `NotFound` (404), `Forbidden` (403) and `Conflict` (409) are **bases** that
  set the status. On their own they are `about:blank` problems, whose title is
  the HTTP status phrase (RFC 9457 §4.2.1). `APIError` itself is
  `urn:e2xgrader:internal-error` (500).
- Specific classes come with the first code that raises them: the XSRF error
  in commit 4, backend errors from M3b on.
- Keyword arguments become extension members of the problem (RFC 9457 §3.2,
  defined by the problem type); they cannot replace the four standard members.

### 2.2 In the OpenAPI document

Two schemas: `Problem` and `ValidationProblem` (`Problem` plus `errors`).
The `/api/v1` router declares them for every route:

- `422`: `ValidationProblem`. This replaces FastAPI's own
  `HTTPValidationError`, which no longer matches what the service sends.
- `default`: `Problem`. Any other error status is typed without listing it
  on each route.

Routes can still declare a specific status (e.g. `404`) where it helps the
reader of the docs.

**Media type:** FastAPI always lists a response model under the route's media
type, `application/json`, while the service sends `application/problem+json`.
A small override of `app.openapi()` moves every error response (`4xx`, `5xx`,
`default`) to `application/problem+json`, so the document matches what is
sent (decided while implementing).

### 2.3 XSRF

jupyter-server-proxy does not check XSRF ("defer to proxied apps"), so the
service does, as a dependency of the `/api/v1` router. Every feature's routes
are included there, so no feature can forget it.

- Safe methods (`GET`, `HEAD`, `OPTIONS`) are not checked.
- **Double submit:** the `_xsrf` cookie must equal the `X-XSRFToken` or
  `X-CSRFToken` header (constant-time comparison). JupyterLab's clients send
  `X-XSRFToken`; `frontend.md`'s `client.ts` sends `X-CSRFToken`.
- **Exempt:** requests with an `Authorization` header. Jupyter has already
  authenticated them before the proxy forwards them, and a browser cannot add
  that header to a cross-site request without a CORS preflight, which Jupyter
  refuses. A token in the URL (`?token=`) is **not** exempt: scripts should
  use the header.

### 2.4 Framing

Jupyter sends `Content-Security-Policy: frame-ancestors 'self'` with its own
pages, but proxied responses do not get it. A middleware sets this header on
every response of the service (unless a response sets its own CSP).

**Exception:** the generic 500 for an unexpected error. Starlette builds it in
`ServerErrorMiddleware`, outside all user middleware, so it has no CSP. It is
a small JSON body with nothing to frame (decided while implementing).

## 3. Implementation

### 3.1 `core`

| File | Content |
|---|---|
| `e2xgrader_core/errors.py` | `APIError`, `NotFound`, `Forbidden`, `Conflict`; no FastAPI import, so backends can raise them |
| `service/problems.py` | `Problem`, `ValidationProblem` (Pydantic), `PROBLEM_RESPONSES` for the router, `use_problem_media_type(app)` for the media type |
| `service/exception_handlers.py` | `add_exception_handlers(app)`: the four rows of §2.1 |
| `service/security.py` | `check_xsrf` (dependency) with its error `XsrfTokenInvalid`, and `add_frame_ancestors(app)` (middleware) |
| `service/app.py` | the `/api/v1` router gets `dependencies=[Depends(check_xsrf)]` and `responses=PROBLEM_RESPONSES`; `create_app` adds the handlers and the middleware |

Notes:

- The handler for `Exception` runs in Starlette's `ServerErrorMiddleware`,
  which re-raises the exception after the response is sent, so uvicorn still
  logs the traceback.
- The shell and static routes of M2 are outside `/api/v1`: they only answer
  `GET` and keep their behaviour, except that their errors are problems too
  and they get the CSP header.

### 3.2 Tests (`core`)

With a test feature whose routes raise each error, take a body and accept
`POST`:

- Each row of §2.1 gives the right status, `application/problem+json` and the
  members; extensions appear, but cannot replace standard members.
- An unexpected exception gives the generic 500 problem and does not leak the
  message.
- The OpenAPI document has `Problem` and `ValidationProblem`, and no
  `HTTPValidationError`.
- XSRF: `GET` passes without a token; `POST` without a cookie, without a
  header or with a mismatch gets a 403 problem; `POST` with matching cookie and
  header (both header names) passes; `POST` with `Authorization` passes.
- Every response (API, shell, static, error) has
  `Content-Security-Policy: frame-ancestors 'self'`.

**Manually:** there is no write endpoint yet (the first one comes in M4), so
the XSRF check is covered by the tests. In the running service: an unknown
`…/e2xgrader/api/v1/nothing` gives a 404 problem, and the browser's network
tab shows the CSP header.

### 3.3 Commits

1. This design note; teacher-mode §8 splits M3 into M3a and M3b.
2. `core`: error classes and problem+json handlers, with tests.
3. `core`: problem schemas in the OpenAPI document, with a test.
4. `core`: XSRF check, with tests.
5. `core`: `frame-ancestors` CSP, with a test.

## 4. To review

- **`default: Problem`** on every route instead of listing each error status
  per route (§2.2).
- **The 500 `detail` is generic**; the traceback only goes to the log (§2.1).
- **Token exemption:** any `Authorization` header is exempt, `?token=` is not
  (§2.3).
- **Only `frame-ancestors`.** A full CSP (e.g. `script-src` with a nonce for
  the shell's inline config) is left for later; it is not needed against
  framing (§2.4).
