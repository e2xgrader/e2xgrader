# Contributing to e2xgrader

This guide gets you from a fresh clone to a running development setup, and
explains how to work in this repository day to day. No prior knowledge of uv
or Yarn workspaces is needed.

1. [How this repository is organized](#1-how-this-repository-is-organized)
2. [Workspaces in five minutes](#2-workspaces-in-five-minutes)
3. [Prerequisites](#3-prerequisites)
4. [First-time setup](#4-first-time-setup)
5. [Everyday development](#5-everyday-development)
6. [Dependencies](#6-dependencies)
7. [Testing and linting](#7-testing-and-linting)
8. [Adding a new package](#8-adding-a-new-package)
9. [Troubleshooting](#9-troubleshooting)

## 1. How this repository is organized

All e2xgrader components live in one repository (a _monorepo_). Each component
is a JupyterLab extension with a Python package and an npm package:

| Folder                  | Python package           | npm package               | Purpose                              |
| ----------------------- | ------------------------ | ------------------------- | ------------------------------------ |
| `packages/core`         | `e2xgrader_core`         | `@e2xgrader/core`         | Shared core and API for cell plugins |
| `packages/choice-cells` | `e2xgrader_choice_cells` | `@e2xgrader/choice-cells` | Single and multiple choice cells     |
| `packages/diagram-cell` | `e2xgrader_diagram_cell` | `@e2xgrader/diagram-cell` | Diagram cell                         |
| `packages/student`      | `e2xgrader_student`      | `@e2xgrader/student`      | Student interface                    |
| `packages/teacher`      | `e2xgrader_teacher`      | `@e2xgrader/teacher`      | Teacher interface                    |

The root `pyproject.toml` is the `e2xgrader` metapackage, which installs the
components in compatible versions. How they depend on each other:

```
core
├── choice-cells   → core
├── diagram-cell   → core
├── student        → core, choice-cells, diagram-cell
└── teacher        → core, choice-cells, diagram-cell
```

> **Student and teacher mode never run together.** They change the JupyterLab
> interface in different ways. Your development environment is always in
> exactly one mode, and the tools in this repository make sure of that.

Important files at the root:

| File                                                         | What it does                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------- |
| `pyproject.toml`                                             | Python workspace configuration and the `e2xgrader` metapackage      |
| `package.json`                                               | JavaScript workspace configuration and all `jlpm` commands          |
| `uv.lock` / `yarn.lock`                                      | Exact versions of all Python / npm dependencies. Always commit them |
| `scripts/dev-mode.sh`, `scripts/watch.sh`                    | Behind `jlpm dev:*` and `jlpm watch`                                |
| `tsconfig.base.json`, `jest.config.base.js`                  | Shared TypeScript and Jest settings, used by every package          |
| `eslint.config.mjs`, `.prettierrc.json`, `.stylelintrc.json` | Lint and formatting rules for the whole repository                  |
| `.syncpackrc.json`                                           | Rules that keep npm dependency versions aligned across packages     |

## 2. Workspaces in five minutes

A _workspace_ manages several packages in one repository as if they were one
project. We use two: **uv** for Python and **Yarn** (as `jlpm`) for JavaScript.
Both work the same way:

|                       | Python (uv)                                        | JavaScript (jlpm / Yarn)                                  |
| --------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| Configured in         | `[tool.uv.workspace]` in the root `pyproject.toml` | `"workspaces"` in the root `package.json`                 |
| Installed into        | one `.venv/` at the root                           | one `node_modules/` at the root                           |
| Exact versions in     | `uv.lock`                                          | `yarn.lock`                                               |
| Internal packages are | installed in editable mode from `packages/*`       | symlinks from `node_modules/@e2xgrader/*` to `packages/*` |

What this means for you:

- **There is one environment for everything.** You never run `pip install -e .`
  or create a virtual environment per package.
- **A change in one package is immediately visible to the others.** If you change
  `core`, `student` uses your local `core`, not a released version.
- **Run commands from the repository root.**
- **Set up and switch modes only with `jlpm dev:student` / `jlpm dev:teacher`**,
  not with a bare `uv sync`. Section [9](#9-troubleshooting) explains why.

## 3. Prerequisites

You need three tools on your `PATH`:

- **git**
- **Node.js** 20.19+, 22.13+ or 24+ (`node --version`)
- **uv**, the Python package manager (`uv --version`), see
  [installing uv](https://docs.astral.sh/uv/getting-started/installation/)

You do **not** need Python, JupyterLab or `jlpm` beforehand. uv creates `.venv/`
with a suitable Python, and JupyterLab comes with it, including `jlpm`.

> **Note: a small conda environment works well.** If you use conda, an
> environment with only Node.js and uv is all you need:
>
> ```bash
> conda create -n e2xgrader-dev -c conda-forge nodejs uv
> ```
>
> Do not install JupyterLab or other e2xgrader packages into it. Everything
> else comes from `.venv/`.

> **Watch out for old environments.** An environment with JupyterLab 3 (e.g.
> from the old e2xgrader) has a `jlpm` that is Yarn 1. This repository refuses
> to work with it and prints an error starting with
> `The engine "yarn" is incompatible`. Section [9](#9-troubleshooting) shows
> the fix.

## 4. First-time setup

**1. Clone the repository**

```bash
git clone <repository-url> e2xgrader
cd e2xgrader
```

**2. Make Node.js and uv available**, e.g. `conda activate e2xgrader-dev`.

**3. Set up a mode.** Pick `teacher` or `student`:

```bash
bash scripts/dev-mode.sh teacher
```

The first run takes a few minutes. It:

1. installs all Python packages of the mode into `.venv/` (editable),
2. installs all npm packages into `node_modules/`,
3. builds all extensions, `core` first,
4. links the extensions of the mode into JupyterLab, so your changes show up
   without reinstalling.

It ends with `Ready: teacher mode`.

**4. Activate the environment**

```bash
source .venv/bin/activate
```

**5. Check that JupyterLab sees the extensions**

```bash
jupyter labextension list
```

You should see four `@e2xgrader/*` extensions marked `enabled OK`: `core`,
`choice-cells`, `diagram-cell` and your mode (`teacher` or `student`).

**6. Start JupyterLab**

```bash
jupyter lab
```

> **VS Code:** select `.venv/bin/python` as the Python interpreter
> (_Python: Select Interpreter_). Otherwise the editor reports packages as
> "not installed".

## 5. Everyday development

### Every new terminal

```bash
conda activate e2xgrader-dev     # 1. only if you use conda: provides node and uv
source .venv/bin/activate        # 2. provides jlpm, jupyter, python, pytest
```

The order matters: whatever you activate last comes first on the `PATH`, and
`jlpm`, `jupyter` and `python` must come from `.venv/`.

### The development loop

Use two terminals:

```bash
jlpm watch      # terminal 1: rebuilds every package of your mode on each change
jupyter lab     # terminal 2
```

| You changed...                                  | Then...                                    |
| ----------------------------------------------- | ------------------------------------------ |
| TypeScript or CSS                               | wait for `jlpm watch`, refresh the browser |
| Python                                          | restart `jupyter lab`                      |
| Settings schema (`schema/`)                     | restart `jlpm watch` and `jupyter lab`     |
| Dependencies, or you pulled changes from others | run `jlpm dev:<mode>` again                |

### Switching modes

Stop `jlpm watch` and `jupyter lab`, then:

```bash
jlpm dev:student     # or: jlpm dev:teacher
```

This removes the other mode completely and sets up the new one.

### Command overview

All commands run from the repository root:

| Command                                 | What it does                                          |
| --------------------------------------- | ----------------------------------------------------- |
| `jlpm dev:teacher` / `jlpm dev:student` | Set up or switch the mode (install, build, link)      |
| `jlpm watch`                            | Rebuild all packages of the active mode on changes    |
| `jlpm build`                            | Build all packages once, in dependency order          |
| `jlpm test`                             | Run the Jest tests of all packages                    |
| `pytest packages/core`                  | Run the Python tests of a package                     |
| `jlpm lint:check`                       | Check formatting and lint rules (as CI does)          |
| `jlpm lint`                             | Fix formatting and lint problems where possible       |
| `jlpm deps:check` / `jlpm deps:fix`     | Check / align npm dependency versions across packages |
| `jlpm clean`                            | Delete build output of all packages                   |

To run a package's own script, use `jlpm workspace <npm name> <script>`, e.g.
`jlpm workspace @e2xgrader/core test`.

## 6. Dependencies

### npm dependencies

```bash
jlpm workspace @e2xgrader/core add <package>        # runtime dependency
jlpm workspace @e2xgrader/core add -D <package>     # dev dependency
jlpm deps:check
```

If several packages use the same dependency, they must use the same version.
`jlpm deps:check` reports differences and `jlpm deps:fix` aligns them.

### Python dependencies

```bash
uv add --no-sync --package e2xgrader-core <package>
jlpm dev:<mode>
```

`uv add` updates the package's `pyproject.toml` and `uv.lock`. Without
`--no-sync`, it would also reinstall the environment without your mode and
without the extension builds. `jlpm dev:<mode>` installs the new dependency
the right way.

### Python development tools

Tools that only developers need (like `pytest`) are listed in the root
`pyproject.toml` as a _dependency group_:

```toml
[dependency-groups]
dev = ["e2xgrader_core[test]"]
```

This means: "for development, also install core together with its `test`
extra". The `test` extra in `packages/core/pyproject.toml` lists the actual
tools. uv installs the `dev` group on every sync, so `jlpm dev:<mode>` brings
the tools along. Dependency groups are never published, so users of
`pip install e2xgrader` do not get them.

Only core is listed because only core has Python tests. Change the group when:

- **another package gets Python tests:** give it a `test` extra and add it,
  e.g. `dev = ["e2xgrader_core[test]", "e2xgrader_teacher[test]"]`;
- **every developer needs another Python tool:** add it directly, e.g.
  `dev = ["e2xgrader_core[test]", "ruff"]`.

Then run `jlpm dev:<mode>` and commit `uv.lock` together with
`pyproject.toml`.

### Dependencies between our own packages

When one package depends on another package from this repository, use a normal
version range that includes the current local version.

**npm** (`package.json`):

```json
"@e2xgrader/core": "^0.1.0-a4"
```

Do **not** use Yarn's `workspace:^` protocol. A package's `package.json` is
shipped unchanged in its Python sdist, and `workspace:` only works inside this
monorepo, so building such an sdist anywhere else would fail. With a normal
range, Yarn still links the local package during development, as long as the
local version fits the range. `jlpm deps:check` enforces this.

**Python** (`pyproject.toml`):

```toml
dependencies = ["e2xgrader_core>=0.1.0a4,<0.2"]
```

The root `pyproject.toml` lists every internal package under
`[tool.uv.sources]`, which makes uv use the local folder instead of PyPI.

> **Keep the Python ranges in sync by hand.** Tooling updates the npm ranges
> when a package gets a new version, but not the ranges in `pyproject.toml`.
> After a breaking release of `core`, update `e2xgrader_core>=…,<…` in the
> packages that depend on it, and in the root `pyproject.toml`.

## 7. Testing and linting

```bash
jlpm test                                   # Jest tests of all packages
jlpm workspace @e2xgrader/core test         # Jest tests of one package
pytest packages/core                        # Python tests (pytest comes with jlpm dev:*)
jlpm lint:check                             # what CI checks
jlpm lint                                   # fix what can be fixed automatically
```

Linting runs once for the whole repository with one configuration (ESLint,
Prettier, Stylelint). Packages have no lint configuration of their own.

The Playwright integration tests in `packages/*/ui-tests` are not yet set up
for the monorepo.

## 8. Adding a new package

New packages start from the official
[JupyterLab extension template](https://github.com/jupyterlab/extension-template),
like the existing ones. The template creates a standalone repository, so a few
files must be removed or adjusted afterwards. The steps below use a cell plugin
called `my-cell` as an example.

**1. Generate the package**

```bash
uvx --with jinja2-time copier copy --trust --skip-tasks \
  https://github.com/jupyterlab/extension-template packages/my-cell
```

Suggested answers:

- kind: `frontend` (or `frontend-and-server` if it needs Python server code)
- labextension name: `@e2xgrader/my-cell`
- Python package name: `e2xgrader_my_cell`
- AI coding assistant rules: no

`--skip-tasks` skips the template's optional post-generation steps. The
template needs `--trust` for a Jinja extension that inserts the current date.

**2. Delete what lives at the repository root**

```bash
cd packages/my-cell
rm -rf .github .yarnrc.yml .copier-answers.yml .prettierignore eslint.config.mjs \
       CONTRIBUTING.md RELEASE.md ui-tests/yarn.lock
cd ../..
```

**3. Use the shared TypeScript and Jest settings.** Replace
`packages/my-cell/tsconfig.json` with:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "lib",
    "rootDir": "src"
  },
  "include": ["src/**/*"]
}
```

and `packages/my-cell/jest.config.js` with:

```js
module.exports = require('../../jest.config.base')(__dirname);
```

**4. Slim down `packages/my-cell/package.json`**

- In `scripts`, remove `eslint`, `eslint:check`, `lint`, `lint:check`,
  `prettier`, `prettier:base`, `prettier:check`, `stylelint`,
  `stylelint:check` and `clean:lintcache`, and remove
  `&& jlpm clean:lintcache` from `clean:all`.
- In `devDependencies`, remove `@eslint/js`, `@jupyter/eslint-plugin`,
  `eslint`, `eslint-config-prettier`, `eslint-plugin-prettier`, `globals`,
  `prettier`, `typescript-eslint` and every `stylelint*` entry.
- Remove the `prettier`, `stylelint` and `resolutions` blocks.
- If the package uses core, add core as a dependency with a range of its
  current version (see `packages/core/package.json`):

  ```json
  "dependencies": {
      "@e2xgrader/core": "^0.1.0-a4"
  }
  ```

  and share it as a singleton in the `jupyterlab` block:

  ```json
  "jupyterlab": {
      "sharedPackages": {
          "@e2xgrader/core": {
              "bundled": false,
              "singleton": true
          }
      }
  }
  ```

  The singleton setting makes all extensions use the one core that JupyterLab
  loads. Without it, the plugin would bundle its own copy, and its tokens would
  not match core's.

**5. Adjust `packages/my-cell/pyproject.toml`**

- Remove the `[tool.jupyter-releaser.options]` and
  `[tool.jupyter-releaser.hooks]` sections.
- If the package uses core, add it to `dependencies`, e.g.
  `"e2xgrader_core>=0.1.0a4,<0.2"`.

**6. Register the package at the root** (`pyproject.toml`)

- Under `[tool.uv.sources]`, add `e2xgrader_my_cell = { workspace = true }`.
- If it should ship with e2xgrader, add it to the metapackage's
  `dependencies`, or to the `dependencies` of `packages/student` and
  `packages/teacher` if it belongs to the built-in cells.

**7. Replace the development sections of `packages/my-cell/README.md`**
(everything from `## Contributing` on) with a pointer to this guide, like the
other packages.

**8. Install, build and check**

```bash
jlpm deps:fix              # align dependency versions with the other packages
jlpm dev:<mode>            # install, build and link, including the new package
jlpm lint                  # format the generated code with the repository's rules
jlpm lint:check && jlpm test
jupyter labextension list  # the new extension should be listed as enabled OK
```

`jlpm dev:*` and `jlpm watch` pick up new packages automatically.

## 9. Troubleshooting

### `The engine "yarn" is incompatible with this module ... Got "1.x"`

You are using `jlpm` from an old JupyterLab 3 environment. Activate `.venv`
after your conda environment (see [every new terminal](#every-new-terminal)),
or call `.venv/bin/jlpm` directly. On a fresh clone, run
`bash scripts/dev-mode.sh <mode>` first, which creates `.venv`.

### `Please install Node.js and npm before continuing installation`

`jlpm` from `.venv` cannot find Node.js. Make sure `node --version` works,
e.g. by activating your conda environment first, then `.venv`.

### `While persisting ... ENOENT` or `Failed to build e2xgrader-...` during `uv sync`

A bare `uv sync` builds all extensions in parallel, and their `jlpm install`
steps collide in the shared `node_modules`. Use `jlpm dev:<mode>` instead.

### Both student and teacher appear in `jupyter labextension list`

Run `jlpm dev:<mode>` to reset the environment to one mode. Also avoid
`uv sync --all-packages`, and running `jupyter-builder watch` inside the other
mode's package: both would install it. `jlpm watch` skips the other mode for
you.

### `jlpm watch` says `No mode set up`

Run `jlpm dev:student` or `jlpm dev:teacher` first.

### My changes do not show up in JupyterLab

Check that `jlpm watch` is running without errors, then reload the browser
(for Python changes: restart `jupyter lab`). If it still does not work, run
`jlpm dev:<mode>` again; it rebuilds everything and restores the links.
