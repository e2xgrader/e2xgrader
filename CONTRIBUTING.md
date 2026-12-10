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

`packages/teacher/teacher-ui` (`@e2xgrader/teacher-ui`) is not a JupyterLab
extension but a standalone React app: the teacher app, which the e2xgrader
service serves at `{base_url}e2xgrader/teacher/` and JupyterLab opens in a tab.
It is part of the teacher package: teacher's build builds it, and the
`e2xgrader_teacher` wheel ships it. It follows
[`docs/dev/frontend.md`](docs/dev/frontend.md) (deviations: teacher-mode D10).

When you develop, you set up **one package plus everything it depends on**,
e.g. `choice-cells` gives you `core` and `choice-cells`. Section
[5.2](#52-which-setup-do-i-need) helps you choose.

> **Student and teacher never run together.** They change the JupyterLab
> interface in different ways. Because neither depends on the other, they are
> never in the same development setup.

Important files at the root:

| File                                                         | What it does                                                           |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `pyproject.toml`                                             | Python workspace configuration and the `e2xgrader` metapackage         |
| `package.json`                                               | JavaScript workspace configuration and all `jlpm` commands             |
| `uv.lock` / `yarn.lock`                                      | Exact versions of all Python / npm dependencies. Always commit them    |
| `scripts/dev.sh`, `scripts/watch.sh`                         | Behind `jlpm dev …` and `jlpm watch`, see [5.5](#55-behind-the-scenes) |
| `tsconfig.base.json`, `jest.config.base.js`                  | Shared TypeScript and Jest settings, used by every package             |
| `eslint.config.mjs`, `.prettierrc.json`, `.stylelintrc.json` | Lint and formatting rules for the whole repository                     |
| `.syncpackrc.json`                                           | Rules that keep npm dependency versions aligned across packages        |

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
  `core`, `choice-cells` uses your local `core`, not a released version.
- **Run commands from the repository root.**
- **Set up and switch only with `jlpm dev <package>`**, not with `uv sync` or
  `pip`. Section [5.5](#55-behind-the-scenes) explains why.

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

**3. Choose what you want to work on** with the table in
[5.2](#52-which-setup-do-i-need), and set it up. For example, for the choice
cells:

```bash
bash scripts/dev.sh choice-cells
```

On a fresh clone, `jlpm` does not exist yet, so the first setup is started
with `bash scripts/dev.sh`. Afterwards you use `jlpm dev`. The first run takes
a few minutes and ends with:

```
Ready: choice-cells (packages/choice-cells packages/core)
```

**4. Activate the environment**

```bash
source .venv/bin/activate
```

**5. Check the setup**

```bash
jlpm dev:status
```

shows the package you set up and, for every package, whether it is installed
and linked into JupyterLab:

```
Setup: choice-cells

package          installed  linked
choice-cells     yes        yes
core             yes        yes
diagram-cell     no         no
student          no         no
teacher          no         no
```

**6. Start JupyterLab**

JupyterLab starts in the directory you call it from. Keep your test notebooks
or test course in a folder outside the repository, and start JupyterLab there
with `scripts/lab.sh`:

```bash
mkdir -p ~/e2x-playground && cd ~/e2x-playground
bash <path to the repository>/scripts/lab.sh
```

An alias in your `~/.bashrc` or `~/.zshrc` saves typing:

```bash
alias e2xlab='bash <path to the repository>/scripts/lab.sh'
```

Options are passed on to JupyterLab, e.g. `e2xlab --port 8889`. Inside the
repository, `jlpm lab` does the same; it works from the root, but not from
inside `packages/`.

Use `scripts/lab.sh` rather than `jupyter lab`: a plain `jupyter lab` also
reads your personal Jupyter config in `~/.jupyter` and `~/.local/share/jupyter`,
and old files there can break e2xgrader in confusing ways. `scripts/lab.sh`
uses `.jupyter-dev/` in the repository instead, no matter where you start it
([5.5](#55-behind-the-scenes)).

> **VS Code:** select `.venv/bin/python` as the Python interpreter
> (_Python: Select Interpreter_). Otherwise the editor reports packages as
> "not installed".

## 5. Everyday development

### 5.1 Every new terminal

```bash
conda activate e2xgrader-dev     # 1. only if you use conda: provides node and uv
source .venv/bin/activate        # 2. provides jlpm, jupyter, python, pytest
```

The order matters: whatever you activate last comes first on the `PATH`, and
`jlpm`, `jupyter` and `python` must come from `.venv/`.

### 5.2 Which setup do I need?

| I want to work on...                                     | Command                                                | The setup contains                |
| -------------------------------------------------------- | ------------------------------------------------------ | --------------------------------- |
| a cell, e.g. the choice cells                            | `jlpm dev choice-cells`                                | core, choice-cells                |
| a cell, and create or edit it with the teacher interface | `jlpm dev teacher`                                     | core, both cells, teacher         |
| core's code: Python server code, TypeScript API, tests   | `jlpm dev core`                                        | core                              |
| core, and see the changes in JupyterLab                  | a package that uses core, e.g. `jlpm dev choice-cells` | that package and its dependencies |
| the student interface                                    | `jlpm dev student`                                     | core, both cells, student         |
| the teacher interface                                    | `jlpm dev teacher`                                     | core, both cells, teacher         |

The rule behind the table: a setup contains the package you name and everything
it depends on (see the tree in [section 1](#1-how-this-repository-is-organized)).
To work on several packages at once, choose the one that depends on all of them.
Changes in any package of the setup show up in JupyterLab.

Cells work on their own: with `jlpm dev choice-cells`, a notebook can use choice
cells without the teacher or student interface. Creating them through the
interface needs `teacher`.

### 5.3 The development loop

Use two terminals:

```bash
jlpm watch      # terminal 1, in the repository: rebuilds the packages of your setup on every change
e2xlab          # terminal 2, in your notebook folder: starts JupyterLab (see step 6 in section 4)
```

| You changed...                                  | Then...                                    |
| ----------------------------------------------- | ------------------------------------------ |
| TypeScript or CSS                               | wait for `jlpm watch`, refresh the browser |
| Python                                          | restart JupyterLab                         |
| A route or model of the service's API           | also regenerate the API types (see below)  |
| Settings schema (`schema/`)                     | restart `jlpm watch` and JupyterLab        |
| Dependencies, or you pulled changes from others | run `jlpm dev <package>` again             |

**The teacher app (`teacher-ui`)**: in the teacher setup, `jlpm watch` also
rebuilds it. After a change, reload the app (in its JupyterLab tab: refresh
the browser). There is no hot reload: Vite's dev server is not set up, because
the app talks to the real service behind Jupyter's login.

**The API types**: `teacher-ui` does not declare the service's request and
response shapes by hand. They are generated from the service's OpenAPI
document into two committed files, `teacher-ui/openapi.json` and
`teacher-ui/src/api/schema.d.ts`. After you change a route or a model of the
service (in core or teacher), regenerate them in the teacher setup:

```bash
jlpm workspace @e2xgrader/teacher-ui generate:api-types
```

Commit both files together with the change, so the diff shows how the API
changed. Never edit them by hand (Prettier and ESLint skip them). CI
regenerates them (`check:api-types`) and fails if the committed files differ.
Background: [`docs/design/teacher-m3b-api-foundation.md`](docs/design/teacher-m3b-api-foundation.md) §3.3.

### 5.4 Switching and cleaning up

Stop `jlpm watch` and JupyterLab first. Then:

| Command              | When                                                         | What it does                                                                                       |
| -------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `jlpm dev <package>` | you want to work on something else                           | switches directly: removes what does not belong to the new setup, adds what is missing             |
| `jlpm dev:status`    | you are not sure what is set up                              | shows the current setup and warns if something is out of place                                     |
| `jlpm dev:clean`     | you want a neutral state                                     | removes the setup and the build output; `.venv` and `node_modules` stay, so the next setup is fast |
| `jlpm dev:reset`     | something is broken, or you want to start like a fresh clone | like `dev:clean`, also deletes `.venv`, `node_modules` and `.jupyter-dev` (JupyterLab settings)    |

After `jlpm dev:reset`, the `jlpm` from `.venv` is gone too; set up again with
`bash scripts/dev.sh <package>`. If `jlpm` still runs, it comes from another
environment (e.g. a conda environment with JupyterLab); one from JupyterLab 3
fails with `The engine "yarn" is incompatible` (see [9](#9-troubleshooting)).

### 5.5 Behind the scenes

You do not need this section for daily work. It explains what the commands do,
and why some obvious alternatives break things.

**`jlpm dev <package>`** (`scripts/dev.sh`):

1. **Removes the JupyterLab links of all our packages** from `.venv`. If uv
   uninstalled a package while its link still existed, it would delete the
   package's build output through the link.
2. **Installs the Python packages:**
   `uv sync --package <python name> --group dev`. uv installs the package and
   everything it depends on and removes everything else. `--group dev` adds the
   development tools ([6.3](#63-python-development-tools)).
   `SKIP_JUPYTER_BUILDER=1` stops uv from building the JavaScript itself: uv
   would build all packages in parallel, and their `jlpm install` steps would
   collide in the shared `node_modules`.
3. **Determines the packages of the setup** from what uv installed
   (`uv export --package …`). This list is used by the next steps and by
   `jlpm watch`.
4. **Builds the JavaScript:** `jlpm install`, then builds only these packages,
   one after another and in dependency order (`core` first).
5. **Links the packages into JupyterLab** (`jupyter-builder develop`), so new
   builds show up without reinstalling, and records the package name in
   `.venv/e2xgrader-dev-setup` for `jlpm dev:status`.

**`jlpm watch`** (`scripts/watch.sh`) watches the packages that `jlpm dev`
linked, and only those. For a package that is not installed,
`jupyter-builder watch` would install it with `pip`, and could put student and
teacher into the same environment.

**`scripts/lab.sh`** (or `jlpm lab`) starts `jupyter lab` from `.venv`, in the
directory you call it from. Jupyter
normally reads config and data from three places: your home directory
(`~/.jupyter`, `~/.local/share/jupyter`), the active environment (`.venv`) and
system folders (`/etc/jupyter`, `/usr/local/share/jupyter`); `jupyter --paths`
lists them. The home directory applies to _every_ environment, so an old config
file or extension there affects this repository too. The script replaces it with
`.jupyter-dev/` in the repository (not committed):

- `.jupyter-dev/config`: config files, JupyterLab settings and workspaces. Put
  config you need for development here, e.g. `jupyter_server_config.py`.
- `.jupyter-dev/data`: data files, e.g. kernels and runtime files.

The config in `.venv` (which enables the server extensions) and the system
folders still apply. `jlpm dev:clean` keeps `.jupyter-dev`; `jlpm dev:reset`
deletes it.

**`jlpm dev:clean`** removes the links, uninstalls our packages
(`uv sync --no-install-workspace`) and deletes the build output.
Third-party packages stay installed. **`jlpm dev:reset`** additionally deletes
`.venv` and `node_modules`.

All scripts use `jlpm`, `jupyter` and `jupyter-builder` from `.venv`, even if
another environment comes first on your `PATH`.

**Therefore, do not call these directly:**

- `uv sync` and `uv run`: both sync the environment on their own, without the
  safeguards above.
- `pip install`: installs outside of uv's control.
- `jupyter-builder develop` or `jupyter-builder watch` in a package outside
  your setup.

### 5.6 Command overview

All commands run from the repository root:

| Command                             | What it does                                              |
| ----------------------------------- | --------------------------------------------------------- |
| `jlpm dev <package>`                | Set up a package and its dependencies, or switch to it    |
| `jlpm dev:status`                   | Show the current setup                                    |
| `jlpm dev:clean` / `jlpm dev:reset` | Remove the setup / go back to the state of a fresh clone  |
| `jlpm watch`                        | Rebuild the packages of the setup on every change         |
| `jlpm lab`                          | Start JupyterLab, isolated from your `~/.jupyter` config  |
|                                     | (from anywhere: `bash <repository>/scripts/lab.sh`)       |
| `jlpm build`                        | Build all packages once, in dependency order              |
| `jlpm test`                         | Run the Jest tests of all packages                        |
| `pytest packages/core`              | Run the Python tests of core                              |
| `pytest packages/teacher`           | Run the Python tests of teacher (teacher setup only)      |
| `jlpm lint:check`                   | Check formatting and lint rules                           |
| `jlpm lint`                         | Fix formatting and lint problems where possible           |
| `jlpm deps:check` / `jlpm deps:fix` | Check / align npm dependency versions across packages     |
| `jlpm clean`                        | Delete the build output of all packages (the setup stays) |

To run a script of a single package, use `jlpm workspace <npm name> <script>`,
e.g. `jlpm workspace @e2xgrader/choice-cells test` or `… build`. Use
`jlpm workspace <npm name> watch` only for packages of your setup
(see [5.5](#55-behind-the-scenes)).

## 6. Dependencies

### 6.1 npm dependencies

```bash
jlpm workspace @e2xgrader/core add <package>        # runtime dependency
jlpm workspace @e2xgrader/core add -D <package>     # dev dependency
jlpm deps:check
```

If several packages use the same dependency, they must use the same version.
`jlpm deps:check` reports differences and `jlpm deps:fix` aligns them.

`teacher-ui` is exempt: it is a standalone app on current React and TypeScript,
while the JupyterLab extensions stay on JupyterLab's versions. `deps:check` only
looks at `packages/*/package.json`, so it does not see `teacher-ui`.

### 6.2 Python dependencies

```bash
uv add --no-sync --package e2xgrader-core <package>
jlpm dev <package>          # your current setup, see jlpm dev:status
```

`uv add` updates the package's `pyproject.toml` and `uv.lock`. Without
`--no-sync`, it would also sync the environment on its own, without the
safeguards of `jlpm dev` ([5.5](#55-behind-the-scenes)). Running
`jlpm dev <package>` again installs the new dependency the right way.

### 6.3 Python development tools

Tools that only developers need (like `pytest` and `ruff`) are listed in the
root `pyproject.toml` as a _dependency group_:

```toml
[dependency-groups]
dev = ["e2xgrader_core[test]", "ruff"]
```

This means: "for development, also install core together with its `test`
extra, and ruff". The `test` extra in `packages/core/pyproject.toml` lists the
actual test tools. `jlpm dev` and CI install this group (`--group dev`).
Dependency groups are never published, so users of `pip install e2xgrader`
do not get them.

Every package's Python tests use these tools (core's and teacher's so far).
**Never add a mode package** (e.g. `e2xgrader_teacher[test]`) to the group:
`jlpm dev` installs the group in every setup, so it would put teacher into a
student setup, and modes are never installed together. If a mode ever needs a
test tool that core's `test` extra does not have, add the tool to core's
extra.

Change the group when **every developer needs another Python tool:** add it
directly, e.g. `dev = ["e2xgrader_core[test]", "ruff", "mypy"]`.

Then run `jlpm dev <package>` and commit `uv.lock` together with
`pyproject.toml`.

### 6.4 Dependencies between our own packages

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
jlpm test                                     # Jest tests of all packages
jlpm workspace @e2xgrader/choice-cells test   # Jest tests of one package
pytest packages/core                          # Python tests of core
pytest packages/teacher                       # Python tests of teacher (teacher setup)
jlpm lint:check                               # check formatting and lint rules
jlpm lint                                     # fix what can be fixed automatically
```

`jlpm test` runs the Jest tests of all packages, also of packages outside your
setup. `pytest packages/core` works in every setup, because every setup
contains core and the development tools. `pytest packages/teacher` needs
teacher installed, so it works only in the teacher setup (`jlpm dev teacher`).

Linting runs once for the whole repository with one configuration (ESLint,
Prettier, Stylelint). Packages have no lint configuration of their own, except
`teacher-ui`: it has its own ESLint config (React rules), which
`jlpm lint:check` and `jlpm lint` run as well. Prettier is the same everywhere.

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
- Python package name: `e2xgrader_my_cell` (suggested from the labextension
  name; accept it)
- repository URL: the URL of this repository (required)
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
- Remove the `dev` extra under `[project.optional-dependencies]` (it lists
  `jupyterlab` and `jupyter-builder`), and the section header if it is then
  empty. It would be published with the package; here, `jlpm dev` provides
  these tools.
- If the package uses core, add it to `dependencies`, e.g.
  `"e2xgrader_core>=0.1.0a4,<0.2"`.

**6. Register the package at the root** (`pyproject.toml`)

- Under `[tool.uv.sources]`, add `e2xgrader_my_cell = { workspace = true }`.
- If it should ship with e2xgrader, add it to the metapackage's
  `dependencies`, or to the `dependencies` of `packages/student` and
  `packages/teacher` if it belongs to the built-in cells.

**7. Replace the development sections of `packages/my-cell/README.md`**
(everything from `## Contributing` on) with a pointer to this guide, like the
other packages. Do not skip this: those sections link to the package's own
`CONTRIBUTING.md`, which step 2 deleted.

**8. Install, build and check**

```bash
jlpm install               # register the new package first (see below)
jlpm deps:fix              # align dependency versions with the other packages
jlpm dev my-cell           # install, build and link the new package and core
jlpm lint                  # format the generated code with the repository's rules
jlpm lint:check && jlpm test
jlpm dev:status            # my-cell should be installed and linked
```

Run `jlpm install` first: until the new package is registered, every `jlpm`
command fails with `Expected workspace … to have been resolved`. After that,
`jlpm dev`, `jlpm dev:status` and `jlpm watch` pick up the new package
automatically.

## 9. Troubleshooting

When something looks wrong, start with `jlpm dev:status`. It shows what is set
up and warns if installed and linked packages do not match. Running
`jlpm dev <package>` again repairs most problems.

### `The engine "yarn" is incompatible with this module ... Got "1.x"`

You are using `jlpm` from an old JupyterLab 3 environment. Activate `.venv`
after your conda environment (see [5.1](#51-every-new-terminal)), or call
`.venv/bin/jlpm` directly. On a fresh clone, run
`bash scripts/dev.sh <package>` first, which creates `.venv`.

### `Please install Node.js and npm before continuing installation`

`jlpm` from `.venv` cannot find Node.js. Make sure `node --version` works,
e.g. by activating your conda environment first, then `.venv`.

### `Expected workspace ... to have been resolved. Run "yarn install"`

A package was added to `packages/` (e.g. by you, or in changes you pulled) and
is not registered yet. Run `jlpm install`.

### `While persisting ... ENOENT` or `Failed to build e2xgrader-...` during `uv sync`

A bare `uv sync` builds all extensions in parallel, and their `jlpm install`
steps collide in the shared `node_modules`. Use `jlpm dev <package>` instead.

### Both student and teacher appear in `jupyter labextension list`

Something was installed outside of `jlpm dev`, e.g. with `uv sync`, `pip` or
`jupyter-builder watch`. Run `jlpm dev <package>` to get a clean setup.

### `jlpm watch` fails with `An error occurred` and `pip install -e`

`jupyter-builder watch` tried to install a package that is not part of your
setup, or a `jupyter-builder` from another environment was used. Use
`jlpm watch` from the repository root; it watches only your setup and uses the
tools from `.venv`.

### `jlpm watch` says `Nothing is set up`

Run `jlpm dev <package>` first.

### My changes do not show up in JupyterLab

Check `jlpm dev:status`: the package must be installed **and** linked. Make sure
`jlpm watch` is running without errors, then refresh the browser (for Python
changes: restart JupyterLab). If it still does not work, run
`jlpm dev <package>` again; it rebuilds everything and restores the links.

### `No nbgrader_config.py file found` when JupyterLab starts

Harmless. nbgrader looks for this file in the directory JupyterLab starts in
and in the Jupyter config folders. You only need one to work with a course
(e.g. the teacher interface); then start JupyterLab in the course directory.

### JupyterLab behaves differently than on a colleague's machine

Old config or extensions in your home directory (`~/.jupyter`,
`~/.local/share/jupyter`) apply to every environment. Start JupyterLab with
`scripts/lab.sh`, which ignores them (see [5.5](#55-behind-the-scenes)). If the
problem only appears with a plain `jupyter lab`, look for the cause in the
folders that `jupyter --paths` lists.
