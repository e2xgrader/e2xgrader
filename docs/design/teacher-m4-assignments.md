# M4: Assignments

Design note for milestone M4 of [`teacher-mode.md`](teacher-mode.md) (§8),
building on M3b ([`teacher-m3b-api-foundation.md`](teacher-m3b-api-foundation.md)).
Status: **draft, under review**.

**Done when:** a teacher can list, create and delete assignments and set their
due dates in the app, end to end, and a read-only course offers none of the
write actions.

M4 is a **minimal prototype**. The app's structure (how assignments,
authoring and grading fit together) is decided later, with feedback from
users. Until then the assignment list is the start page, and everything else
happens in dialogs. Like the top bar (M3b), the layout is provisional.

## 1. Workflow

**Who:** a teacher who opens the app. Assignment content (notebooks) is still
written in JupyterLab, in `source/<name>/`.

1. **List:** the start page shows the course's assignments in a table:
   *name*, *due date* (in the browser's time zone, or *No due date*),
   *status* (*Draft* or *Released*) and *submissions*. Sorted by due date,
   then name, as in nbgrader. Without assignments: *No assignments yet.*
2. **Create:** *New assignment* opens a dialog with a **name** and an
   optional **due date**. The name is checked while typing: letters, digits,
   `_` and `-`, starting with a letter or digit (e.g. `Assignment_1`,
   `week-03`). *Create* adds the assignment and closes the dialog. A name that
   exists already shows the problem's `detail` in the dialog.
3. **Due date:** *Edit due date* on a row opens a dialog with the current due
   date. The teacher changes or clears it and saves.
4. **Delete:** *Delete* is offered only for **drafts without submissions**
   (never released, nothing collected). A confirmation dialog asks the teacher
   to type the assignment's name. Deleting removes the assignment's source
   folder, its generated release version and its gradebook entry. Released
   assignments, and assignments with submissions, cannot be deleted: their
   *Delete* is disabled, with the rule ("Only drafts without submissions can
   be deleted.") as its tooltip. This deviates from frontend.md, which hides
   what isn't allowed: trying it showed that hiding *Delete* on some rows made
   *Edit due date* jump around.
5. **Read-only course:** *New assignment*, *Edit due date* and *Delete* are
   not shown.

Not in M4: renaming, an assignment page, workflow steps (generate, release,
… are M5), opening the source folder in JupyterLab.

## 2. API

Teacher routes, under the feature prefix: `/api/v1/teacher/assignments`.
Plain `def` endpoints (nbgrader blocks; teacher-mode §4.1).

### 2.1 Models

```jsonc
// Assignment
{
  "name": "week-03",
  "duedate": "2026-12-18T22:59:00Z",   // UTC, or null
  "status": "draft",                   // "draft" | "released"
  "num_submissions": 0,
  "actions": { "update": true, "delete": true }
}
```

- `duedate` is an aware datetime. Responses are in UTC; requests may use any
  offset. The UI converts to and from the browser's time zone. nbgrader's
  `timezone` setting is not used for display.
- **`actions`** is the first state-dependent actions tree (teacher-mode D5):
  - `update`: the course is writable;
  - `delete`: the course is writable, the status is `draft` and there are no
    submissions.
- The collection carries the collection's actions:
  `{ "assignments": [...], "actions": { "create": true } }`.

### 2.2 Endpoints

| Method and path | Body | Answer | Problems |
|---|---|---|---|
| `GET /assignments` | | `200` collection | |
| `POST /assignments` | `{name, duedate?}` | `201` assignment | `409 assignment-exists`, `403 course-read-only`, `422` (name pattern) |
| `PATCH /assignments/{name}` | `{duedate}` (`null` clears) | `200` assignment | `404 assignment-not-found`, `403 course-read-only` |
| `DELETE /assignments/{name}` | | `204` | `404 assignment-not-found`, `409 assignment-not-deletable` (detail says why), `403 course-read-only` |

Problem types are `urn:e2xgrader:<name>`, one error class each (M3a). No
`GET /assignments/{name}`: nothing needs it yet.

## 3. Implementation

### 3.1 Backends: `core`'s nouns and plumbing, teacher's verbs

Split as in [`modes.md`](modes.md) MD7 (decided while implementing M4).

**`core`** (`service/backend.py`, `errors.py`), what every mode needs:

- `NbgraderBackend` makes its plumbing public: `require_writable()` (raises
  `CourseReadOnly`), `api()` (`NbGraderAPI`), `gradebook()`, `folder()`.
- Noun errors in `errors.py`: `CourseReadOnly` (`Forbidden`),
  `AssignmentNotFound`, `AssignmentExists`, and the assignment name pattern
  `ASSIGNMENT_NAME`.

**teacher** (`e2xgrader_teacher/service/backend.py`, `e2xgrader_teacher/errors.py`),
the verbs: a `TeacherBackend` that receives `core`'s backend (composition,
through a FastAPI dependency) and holds:

- Model `Assignment(name, duedate, status, num_submissions)`, without
  `actions`: those are an API concern. It is **our** shape, always complete.
  nbgrader's assignment dicts never reach the API: their fields depend on
  whether a gradebook entry exists, and they repeat the due date as display
  strings. The backend maps them, and later fields (scores, notebooks) are
  added to our model when a workflow needs them.
- `list_assignments()`: from `NbGraderAPI.get_assignments()`. An assignment
  is a folder in `source/`; the gradebook entry is optional, as in nbgrader.
- `create_assignment(name, duedate)`: `Conflict` if `source/<name>` exists;
  otherwise creates the gradebook entry and the folder, as formgrader does.
- `set_duedate(name, duedate)`: updates (or creates) the gradebook entry.
- `delete_assignment(name)`: `Conflict` unless draft and without submissions
  (neither in `submitted/` nor in the gradebook); then removes
  `source/<name>`, `release/<name>` and the gradebook entry.
- Every write calls `require_writable()` first. The UI hides the actions; the
  backend enforces them.
- Existence is checked against nbgrader's listing of `source/`, never with a
  path check: `source/..` is the course directory.
- Verb error in teacher's `errors.py`: `AssignmentNotDeletable` (`Conflict`,
  with the reason).

### 3.2 `teacher`: the `assignments` routes

- `e2xgrader_teacher/service/assignments/`: `schemas.py` (responses with
  `actions`, `AssignmentCreate` with the name `pattern`, `AssignmentUpdate`),
  `actions.py` (the rules from §2.1), `router.py`.
- The feature's router includes it; `openapi.json` and `schema.d.ts` are
  regenerated.
- **Python tests for teacher:** the package has none yet. They go in
  `e2xgrader_teacher/tests/` and use the tools the `dev` group already
  installs (`e2xgrader_core[test]`); teacher gets no `test` extra. Listing
  teacher in the `dev` group would install it into student setups too, and
  modes are never installed together (found while implementing). CI's
  `python` job runs them on every Python version, after installing teacher.

### 3.3 `teacher-ui`

- `api/assignments.ts` (`assignmentAPI`), types in `api/types.ts`.
- `hooks/assignments/`: `keys.ts`, `queries.ts` (`useAssignments`),
  `mutations.ts` (`useCreateAssignment`, `useUpdateAssignmentDuedate`,
  `useDeleteAssignment`; each invalidates the list).
- `domain/assignments.ts`: status labels, the name pattern (a copy of the
  server's, for inline validation; the server decides), action texts typed
  against `AssignmentActions` (`frontend.md` §7.3).
- `lib/dates.ts`: due date display, and conversion between
  `<input type="datetime-local">` and ISO 8601.
- `components/ui/`: the primitives M4 needs (`frontend.md` §9.3), no more:
  `Button`, `Alert`, `Modal`, `ConfirmDialog`. A plain table, not
  `DataTable`.
- `components/assignments/`: `AssignmentsPage` (replaces `StartPage`),
  `AssignmentTable`, `CreateAssignmentDialog`, `EditDuedateDialog`,
  `DeleteAssignmentDialog`.

### 3.4 Tests

- `core`: the public helpers (`require_writable`, `folder`, `api`,
  `gradebook`) and the name pattern.
- `teacher`, backend against a temporary course directory: list (with and
  without gradebook entry), create (exists), due date (set, clear), delete
  (draft, released, with submissions, `..`), read-only for every write.
- `teacher`, routes with a fake backend: status codes, problems, the
  `actions` rules, the name pattern.
- `teacher-ui`: type check, build, `check:api-types`.
- **Manually:** §1 end to end, including a read-only course and an assignment
  released and collected with nbgrader's CLI (no *Delete*).

### 3.5 Commits

1. This design note; teacher-mode §4.2 updated.
2. Ownership rule: modes.md MD7; teacher-mode D11, D13, §3.1; student-mode
   S4; this note's §3.
3. `core`: public backend plumbing and noun errors, with tests.
4. `teacher`: Python test setup (extra, dev group, CI).
5. `teacher`: `TeacherBackend` with assignments, with tests.
6. `teacher`: `assignments` routes, with tests; regenerated types.
7. `teacher-ui`: `assignmentAPI` and hooks.
8. `teacher-ui`: UI primitives (`Button`, `Alert`, `Modal`, `ConfirmDialog`).
9. `teacher-ui`: assignment list.
10. `teacher-ui`: create dialog.
11. `teacher-ui`: due date dialog.
12. `teacher-ui`: delete dialog.

## 4. To review

- **Delete removes files** (§1.4): only for drafts without submissions, and
  only what can be recreated or what the teacher wrote in `source/`.
- **Due dates in the browser's time zone** (§2.1), not nbgrader's `timezone`
  setting.
- **No icons yet:** text buttons (e.g. *Close*) until the layout settles;
  `lucide-react` (`frontend.md` §9.3) comes with the real design.
