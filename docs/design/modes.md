# Modes: what is active where

How the modes of e2xgrader relate to each other and to `core`. It overrides the
parts of [`teacher-mode.md`](teacher-mode.md) and
[`student-mode.md`](student-mode.md) listed in §6.

Status: direction agreed on 2026-12-09, details under review.

## 1. What a mode is

- A mode is an **installed package**: `e2xgrader_teacher`, `e2xgrader_student`,
  and later `e2xgrader_student_exam`. One mode per environment (teacher D8).
- `core` is installed in every mode.
- **Code used by more than one mode lives in `core`; code used by one mode
  lives in that mode's package.**

## 2. Features per mode

| Feature | teacher | student | student_exam |
|---|---|---|---|
| e2x cells (choice, diagram, …) | ✓ | ✓ | ✓ |
| Notebook authoring (task and cell metadata, toolbar) | ✓ | – | – |
| Teacher app (grading, assignments, authoring) | ✓ | – | – |
| Assignments view (list, fetch) | – | ✓ | ✓ |
| Submit and receipt | – | ✓ | ✓ |
| Feedback | – | ✓ | optional |
| Shared materials | – | ✓ | ✓ |
| Exam restrictions and exit screen | – | – | ✓ |
| Validate | deferred | deferred | deferred |
| nbgrader's own UI | – | – | – |

- **Validate** is deferred in all modes. Nobody uses it, and what it checks is
  opaque to students. It may come back as an optional check (student S7).
- **Feedback during exams** may be available but is not required.

## 3. Decisions

| # | Decision | Reason |
|---|---|---|
| MD1 | **`core` switches off nbgrader's UI in every mode**: its four server extensions (formgrader, assignment_list, course_list, validate_assignment) and its six labextension plugins. Mode packages never deal with nbgrader. | One place instead of one per mode. It also ends the route collision between `core` and nbgrader (§5). |
| MD2 | **One service, in `core`**: FastAPI behind `jupyter-server-proxy`, proxy name `e2xgrader`. It replaces the separate teacher and student services. | Contracts, backends and the exchange exist once and serve every mode. One process per workspace. |
| MD3 | **Modes add features to the service** through the entry point group `e2xgrader.features`. A feature is a name and a FastAPI router (more parts, such as a UI bundle, from M2 on). | Mode = installed package. Installing a mode mounts its API; nothing has to be configured. |
| MD4 | A feature's API is mounted at **`/api/v1/<feature>/`**. `core`'s own endpoints (`version`, `context`) are at `/api/v1/`. | Features cannot collide, and the URL shows which package owns an endpoint. |
| MD5 | **`student_exam` builds on `student`**: it depends on it, adds exam features, and switches off more JupyterLab plugins. | JupyterLab's `disabledExtensions` only add up, so a stricter mode on top of a looser one fits. A consequence: `student_exam` cannot remove a feature that `student` adds. |
| MD6 | **Breaking changes are allowed.** This repository is not used in production; the old e2xgrader (digiklausur/e2xgrader) is. | Students have no assignment list between MD1 and the new assignments page. `core`'s Tornado APIs are removed once the service replaces them. |

## 4. How it fits together

```text
packages/core/e2xgrader_core/
├── proxy.py               jupyter-server-proxy entry point "e2xgrader"
├── service/
│   ├── app.py             create_app(features): core routes + one router per feature
│   ├── __main__.py        started by the proxy
│   ├── features.py        Feature model, loading from entry points
│   └── version/           GET /api/v1/version
└── (M3) errors, contract/, backends/nbgrader/, loader, context/

packages/teacher/e2xgrader_teacher/service/   feature "teacher"
packages/student/e2xgrader_student/service/   feature "student"
```

Registering a feature, e.g. in `packages/student/pyproject.toml`:

```toml
[project.entry-points."e2xgrader.features"]
student = "e2xgrader_student.service:feature"
```

URLs, all under the Jupyter server's `base_url`:

| URL | What |
|---|---|
| `…/e2xgrader/api/v1/version` | `core` |
| `…/e2xgrader/api/v1/<feature>/…` | A feature's API |
| `…/e2xgrader/docs` | Interactive API docs of everything installed |
| `…/e2xgrader/<feature>/…` | A feature's UI page, e.g. the teacher app (decided in M2) |

## 5. Finding: the route collision

`core` registers the same Tornado routes as nbgrader's `assignment_list`
server extension: `{base_url}assignments`, `assignments/(fetch|submit|fetch_feedback)`,
`courses` and `nbgrader_version`. Tornado answers with the handler registered
first, and jupyter_server loads extensions in alphabetical order, so `core`
wins only because of its name. MD1 removes nbgrader's routes; the new service
replaces `core`'s.

## 6. Changes to the plans

| Where | Change |
|---|---|
| teacher D3, D14, §3.1, §3.2 | The service, proxy entry point and URLs move to `core` (MD2, MD4). Teacher adds the feature `teacher`. |
| teacher D9, §3.3 | `core` switches nbgrader off, not `teacher` (MD1). |
| teacher D13 | Contracts and backends live in `core`. |
| teacher M1 | Mode wiring happens in `core`. |
| teacher Q4 | Resolved: `core`'s Tornado APIs go away (MD6). |
| student S2 | Sidebar or main-area tab is open again (§7). |
| student S4 | No separate student service; student adds the feature `student`. |
| Issue #6 | The submit code it describes is replaced by the new student UI. |

## 7. Open

- **Form of the assignments view**: a JupyterLab sidebar panel or a tab in the
  main area. In the classic Notebook it was a tab next to the file browser.
  Decided in the student milestones, from the workflow (student S2 is open
  again until then).
- **Teacher and student installed together** is not a supported setup. MD4
  keeps it from breaking, but the JupyterLab side is not tested.
- **Exam restrictions**: which JupyterLab plugins `student_exam` switches off is
  decided in its own milestone.
