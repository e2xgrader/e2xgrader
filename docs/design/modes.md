# Modes: what is active where

How the modes of e2xgrader relate to each other and to `core`. It overrides the
parts of [`teacher-mode.md`](teacher-mode.md) and
[`student-mode.md`](student-mode.md) listed in §6.

Status: direction agreed on 2026-12-09, details under review.

## 1. What a mode is

- A mode is an **installed package**: `e2xgrader_teacher`, `e2xgrader_student`,
  and later `e2xgrader_student_exam`. One mode per environment (teacher D8).
- `core` is installed in every mode.
- **`core` owns the nouns, modes own the verbs** (§1.1, MD7).

### 1.1 Who owns what: nouns and verbs

- **Nouns** are what every mode talks about: course, assignment, student,
  submission. Their identity, naming rules, and the errors that make sense
  without a particular operation (*not found*, *exists*, *read-only*) live in
  **`core`**.
- **Verbs** are what one mode's user does (create, delete, grade; fetch,
  submit), with that mode's rules for them and the way it shows things
  (response models, `actions`). They live in **that mode's package**.
- **The exchange** connects both sides (teacher releases and collects, student
  fetches and submits), so its contract is shared and lives in **`core`**
  (student S5).
- **Plumbing** that every mode's backend needs (reading nbgrader's config, the
  course, the writable check, creating nbgrader's API and gradebook) lives in
  **`core`**.

To place something, ask: **does it still make sense without a specific
operation?** Yes: a noun, `core`. No: a verb, the mode. When unsure, the mode:
moving something into `core` later is cheap, moving it out is not.

Worked example (teacher M4, student fetch):

| Thing | Where | Why |
|---|---|---|
| `AssignmentNotFound`, `AssignmentExists`, the assignment name pattern | `core` | Noun: teacher's delete and student's fetch both meet them |
| `CourseReadOnly`, `CourseNotConfigured` | `core` | Noun: the course |
| `AssignmentNotDeletable` | teacher | Only meaningful for teacher's *delete* |
| Listing `source/`, create, due date, delete | teacher | Teacher verbs |
| Teacher's `Assignment` (status, submissions, `actions`) | teacher | Teacher's view of the noun |
| Fetch, submit, their errors | student | Student verbs |
| Config, `course()`, writable check, nbgrader API and gradebook factories | `core` | Plumbing |

Every package has the same layout, so there is one place to look:

```text
e2xgrader_<package>/
├── errors.py         core: the bases and noun errors; a mode: its verb errors
└── service/
    ├── backend.py    nbgrader access: core has the plumbing; a mode has its verbs, built on core's
    └── <resource>/   router.py, schemas.py: the API (core: context; a mode: its resources)
```

nbgrader is imported **only in `backend.py` files**. Routes never import it,
and tests replace backends through FastAPI dependencies.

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
| MD2 | **One service, in `core`**: FastAPI behind `jupyter-server-proxy`, proxy name `e2xgrader`. It replaces the separate teacher and student services. | The service, its nbgrader plumbing and the exchange exist once and serve every mode (MD7). One process per workspace. |
| MD3 | **Modes add features to the service** through the entry point group `e2xgrader.features`. A feature is a name and a FastAPI router (more parts, such as a UI bundle, from M2 on). | Mode = installed package. Installing a mode mounts its API; nothing has to be configured. |
| MD4 | A feature's API is mounted at **`/api/v1/<feature>/`**. `core`'s own endpoints (`version`, `context`) are at `/api/v1/`. | Features cannot collide, and the URL shows which package owns an endpoint. |
| MD5 | **`student_exam` builds on `student`**: it depends on it, adds exam features, and switches off more JupyterLab plugins. | JupyterLab's `disabledExtensions` only add up, so a stricter mode on top of a looser one fits. A consequence: `student_exam` cannot remove a feature that `student` adds. |
| MD6 | **Breaking changes are allowed.** This repository is not used in production; the old e2xgrader (digiklausur/e2xgrader) is. | Students have no assignment list between MD1 and the new assignments page. `core`'s Tornado APIs are removed once the service replaces them. |
| MD7 | **`core` owns the nouns, modes own the verbs** (§1.1): shared vocabulary, noun errors, the exchange contract and nbgrader plumbing in `core`; each mode's operations, their rules and its API views in the mode's package. nbgrader is imported only in `backend.py` files. Decided in teacher M4. | Clear ownership with one question to ask ("does it make sense without a specific operation?"). `core` does not grow into the teacher package, and an error such as *assignment not found* does not move when a second mode starts raising it. |

## 4. How it fits together

```text
packages/core/e2xgrader_core/
├── proxy.py               jupyter-server-proxy entry point "e2xgrader"
├── errors.py              the bases and noun errors (MD7)
└── service/
    ├── app.py             create_app(features): core routes + one router per feature
    ├── __main__.py        started by the proxy
    ├── features.py        Feature model, loading from entry points
    ├── backend.py         nbgrader plumbing (MD7)
    ├── version/           GET /api/v1/version
    └── context/           GET /api/v1/context

packages/teacher/e2xgrader_teacher/   errors.py; service/: feature "teacher", backend.py, assignments/
packages/student/e2xgrader_student/   service/: feature "student"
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
| teacher D11 | The teacher parts of `E2XGraderAPI` move into teacher's backend, not `core`'s (MD7). |
| teacher D13 | nbgrader plumbing and the exchange contract live in `core`; each mode's nbgrader operations in its own `backend.py` (MD7). |
| teacher M1 | Mode wiring happens in `core`. |
| teacher Q4 | Resolved: `core`'s Tornado APIs go away (MD6). |
| student S2 | Sidebar or main-area tab is open again (§7). |
| student S4 | No separate student service; student adds the feature `student`. Its fetch and submit live in student's own `backend.py`, on `core`'s plumbing (MD7). |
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
