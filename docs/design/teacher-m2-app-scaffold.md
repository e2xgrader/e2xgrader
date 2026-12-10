# M2: App scaffold

Design note for milestone M2 of [`teacher-mode.md`](teacher-mode.md) (§8),
building on M1 ([`teacher-m1-mode-wiring.md`](teacher-m1-mode-wiring.md)) and
[`modes.md`](modes.md). Status: **draft, under review**.

**Done when:** the empty app opens in a JupyterLab tab and in a browser tab,
also under a JupyterHub-style `base_url`.

M2 builds the empty frame of the teacher app and the way into it: the
`teacher-ui` project, how the service serves it, how it is built and checked,
and the JupyterLab entries that open it. The API layer, errors and the first
data come in M3.

## 1. Workflow

**Who:** a teacher in JupyterLab with teacher mode installed.

1. The **launcher** has a card **e2xgrader**. JupyterLab has a top-level menu
   **e2xgrader** with *Open e2xgrader* and *Open e2xgrader in a new browser
   tab*. The command palette has both commands (category *e2xgrader*).
2. The launcher card and *Open e2xgrader* open the app in a **JupyterLab tab**
   titled *e2xgrader*. If that tab is already open, it is activated instead of
   opening a second one.
3. *Open e2xgrader in a new browser tab* opens the same app at
   `{base_url}e2xgrader/teacher/`.
4. The app shows a header *e2xgrader* and an empty start page that says the
   features follow. It uses the theme from `frontend.md` §9.
5. Reloading the page or opening a bookmarked deep link (e.g.
   `…/e2xgrader/teacher/some/page`) shows the app again; an unknown page leads
   back to the start page.

## 2. API

No new JSON endpoint. The service gets **page routes** for features with a UI
(not part of the OpenAPI document). They settle the paths that teacher-mode
§3.2 and modes §4 left open:

| URL | What |
|---|---|
| `…/e2xgrader/<feature>/` and everything below | The HTML shell (catch-all, so `BrowserRouter` deep links work) |
| `…/e2xgrader/<feature>` | Redirect to `…/e2xgrader/<feature>/`, with the relative `Location: <feature>/` (see below) |
| `…/e2xgrader/static/<feature>/…` | The Vite bundle |

For teacher this is `…/e2xgrader/teacher/` and `…/e2xgrader/static/teacher/`.

The shell sets the runtime configuration (`frontend.md` §4):

```js
window.__APP_CONFIG__ = {
  baseUrl: "<root_path>/teacher",   // router basename
  apiUrl: "<root_path>/api/v1",
};
```

`<root_path>` is the public prefix that uvicorn sets on every request
(`/user/<name>/e2xgrader` on a hub), so the app is still built without knowing
where it is deployed. The JupyterLab URLs the app will link to (teacher-mode
§3.2) are added when the first link needs them.

**Redirects must be relative.** With `absolute_url: False`, jupyter-server-proxy
prepends its prefix to every redirect `Location` that starts with `/`. A
redirect to `<root_path>/<feature>/` therefore came out as
`/e2xgrader/e2xgrader/<feature>/` (found in the manual test).

## 3. Implementation

### 3.1 `core`: serving a feature's app

- `Feature` gets an optional `app: AppBundle | None = None`.
  `AppBundle(directory: Path, title: str)`: where the built bundle lies and the
  page title.
- `create_app()` adds, per feature with an app, the shell routes and a
  `StaticFiles` mount at `/static/<name>`.
- **The shell** is one small HTML template in `core` (`service/shell.py`), the
  same for every feature: `window.__APP_CONFIG__`, `assets/main.css`,
  `main.js` (`type="module"`) and `<div id="root">`. The config is written as
  JSON with `</` escaped; the title is HTML-escaped.
- **Caching:** the bundle has fixed, unhashed file names (`frontend.md` §3).
  Static responses get `Cache-Control: no-cache`, so the browser revalidates
  each file (a cheap `304` when unchanged) and never runs an old bundle after
  an update. This also covers chunks, which a version query string on
  `main.js` would not.
- **Missing bundle:** if the directory does not exist (a dev setup without a
  frontend build), the service still starts and logs a warning; the files
  answer 404.
- **Reserved names:** a feature cannot be called `api`, `static`, `docs`,
  `redoc` or `openapi.json`, because its pages would collide with those paths.
  `load_features()` skips it with an error, like other broken features.

### 3.2 `teacher`: the feature

```toml
[project.entry-points."e2xgrader.features"]
teacher = "e2xgrader_teacher.service:feature"
```

`feature = Feature(router=APIRouter(), app=AppBundle(<static dir>, "e2xgrader"))`.
The router stays empty until the first teacher endpoint (M3/M4).

### 3.3 `teacher-ui`: the app

A new project at `packages/teacher/teacher-ui/`, set up along the
`frontend.md` checklist (§13), steps 1–5:

- Vite `react-ts` template without the demo files; React 19, React Router,
  Tailwind 4 (`@tailwindcss/vite`), at their current versions.
- `vite.config.ts`, the `tsconfig` files and `eslint.config.js` from §3; the
  build writes to `e2xgrader_teacher/service/static/teacher-ui/` with fixed
  file names.
- `index.css` with the theme from §9.1; `config.ts` and `main.tsx` from §4;
  `App.tsx` with the start page and a catch-all back to it (§8.1).
- **Deferred to M3:** TanStack Query, the `api/` layer, the OpenAPI types and
  `check:api-types` (checklist steps 6–7). They come with the first data, and
  `frontend.md` says to add a dependency only when code uses it.
- **Deferred until needed:** `lucide-react` and the `components/ui/`
  primitives (checklist step 8).

**Deviations from `frontend.md`**, recorded in teacher-mode D10:

- `jlpm` instead of `npm` (already in D10).
- **The repo's Prettier style** (single quotes, no trailing commas) instead of
  Prettier defaults: one style in the whole repository, checked by the root
  `prettier:check`.
- **No `eslint-plugin-react-refresh`:** its rule only matters for hot reload
  with Vite's dev server, which is not used (§3.5).
- **Path aliases** only `@` and `@components` for now; `@api`, `@hooks` and
  `@domain` come with their folders.

### 3.4 Workspace, versions, build and CI

- **Workspace:** the root `package.json` lists `packages/teacher/teacher-ui`
  in `workspaces`, so `jlpm install` covers it and there is one lockfile. It
  cannot live directly in `packages/`: uv treats every folder there as a Python
  workspace member and fails without a `pyproject.toml`.
- **Versions:** `teacher-ui` stays outside syncpack's `source` list. The
  JupyterLab extensions are tied to JupyterLab's React 18 and TypeScript;
  `teacher-ui` is a standalone app on current versions, and syncpack would
  report those as mismatches.
- **Build:**
  - `teacher-ui`'s `build` is `tsc -b && vite build`.
  - `packages/teacher`'s `build` and `build:prod` also build `teacher-ui`
    (`build:ui`), so `jlpm dev teacher` (which builds only the setup's
    packages), `pip install` (`hatch-jupyter-builder`) and CI produce both
    bundles. The root `build` excludes `teacher-ui` so it is not built twice;
    the root `build:prod` does not reach it, because `teacher-ui` has no
    `build:prod` script.
  - The wheel and sdist include the bundle through hatch `artifacts` (it is
    build output and ignored by git); `main.js` joins the `ensured-targets`
    and `skip-if-exists`.
  - `packages/teacher`'s `watch` also runs `vite build --watch`, so `jlpm watch`
    covers it; `clean:all` removes the bundle.
- **Lint:** the root `lint:check` also runs `teacher-ui`'s own ESLint config;
  the root ESLint only covers `packages/*/src`. CI keeps calling
  `jlpm lint:check`, so the workflow does not change.
- **Tests:** none in `teacher-ui` yet; the build (including `tsc`) runs in
  CI's `jlpm build`. A test runner comes with the first logic worth testing.

### 3.5 Developing the app

Change code, `jlpm watch` rebuilds, reload the app tab. The app talks to the
real service behind Jupyter's proxy, with Jupyter's login and XSRF cookie.
Vite's dev server with hot reload is not set up: it would need a proxy to
Jupyter with authentication. Revisit if the rebuild loop is too slow.

### 3.6 `teacher` labextension: opening the app

A new plugin in `packages/teacher/src`:

- **Commands** `e2xgrader:open-app` (JupyterLab tab) and
  `e2xgrader:open-app-in-browser-tab`.
- **JupyterLab tab:** a `MainAreaWidget` with JupyterLab's `IFrame` widget,
  tracked so that a second *Open* activates the existing tab. The `IFrame`
  sandbox allows `allow-scripts`, `allow-same-origin` (cookies for login and
  XSRF), `allow-forms`, `allow-downloads` (exports, M7), `allow-popups`
  (links opened in a new tab) and `popups-to-escape-sandbox` (such tabs are
  not sandboxed themselves). This is the same approach as nbgrader's
  `FormgraderWidget`.
- **URL:** `URLExt.join(PageConfig.getBaseUrl(), 'e2xgrader/teacher/')`. The
  path is the contract from §2: proxy name plus feature name.
- **Launcher card** (category *e2xgrader*, placeholder icon) and the **main
  menu** *e2xgrader*, defined in the plugin's settings schema
  (`schema/app.json`, `jupyter.lab.menus`).

### 3.7 Tests

- `core`, with a test feature and a temporary bundle directory: the shell
  answers on `/<name>/` and on a deep link, contains the config with the
  `root_path`, and escapes it; `/<name>` redirects; static files answer with
  `Cache-Control: no-cache`; a missing directory does not stop the app; a
  reserved name is skipped.
- `teacher-ui`: type check and build in CI.
- Manually: the workflow above, locally and with
  `jlpm lab --ServerApp.base_url=/user/test/`. On a real hub once the dev image
  without legacy e2xgrader exists.

### 3.8 Commits

1. This design note.
2. `core`: features with an app (shell, static files, reserved names), with
   tests.
3. `teacher-ui` scaffold: workspace entry, configs, theme, start page; lint
   wiring.
4. Build integration: `teacher`'s `build:prod`, wheel artifacts, `jlpm watch`.
5. `teacher` registers its feature.
6. JupyterLab commands, launcher card and main menu.
7. Docs: deviations in teacher-mode D10, developing `teacher-ui` in
   CONTRIBUTING.md.

## 4. To review

- **`Cache-Control: no-cache`** on the bundle instead of a version query
  string (§3.1).
- **TanStack Query and the API layer move to M3**, although the checklist puts
  them into the scaffold (§3.3).
- **No Vite dev server**: build-and-reload against the real service (§3.5).
- **One app tab**: *Open* activates an existing app tab instead of opening a
  second one (§1).
