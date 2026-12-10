# Student mode: design and plan

This document plans the redesign of what students do with assignments: get
them, submit them and get feedback. It follows the same method and
architecture as [`teacher-mode.md`](teacher-mode.md): workflow first, then the
API, then the implementation. Update it when a decision changes.

Which features are active in which mode, and what lives in `core` and is
shared with teacher mode, is in [`modes.md`](modes.md).

## 1. Context

- **One workspace = one course.** In all our setups a course is tied to one
  workspace (image and resources). A student sees exactly one course; there is
  no course list or course picker.
- **What students do:** get an assignment, work on it, submit it (again, if
  they want), and get the feedback for a submission.
- **What is wrong today:**
  - `core`'s assignment-list backend (`AssignmentListApp`) returns odd
    responses: failures come back as HTTP 200 with `success: false`, and
    placeholder strings are sent as receipt data.
  - The UI invites mistakes: students often click *Submit* right after
    fetching, and when nothing is released yet, not even the course is shown.
  - The submit button reports a failure even when the submission succeeds
    ([#6](https://github.com/e2xgrader/e2xgrader/issues/6)). The new student
    UI replaces this code ([`modes.md`](modes.md) MD6).

## 2. Decisions

| # | Decision | Reason |
|---|---|---|
| S1 | The course is the context of the workspace. It comes from the API (`GET /context`), not from released assignments or from config read by the frontend. | One course per workspace. The course must show even when nothing is released. |
| S2 | The frontend is a **JupyterLab extension** in `packages/student`: an assignments view and a command in the notebook toolbar for submitting. Whether the view is a sidebar panel or a main-area tab is open (Q3). | Students work in notebooks; *Open* and *Submit* belong next to them. |
| S3 | From `frontend.md`, the student extension adopts the API and data conventions: generated types, `api/` → `hooks/` layering, TanStack Query. It uses **JupyterLab's CSS variables instead of Tailwind**. | Same safety as the teacher app, but a native look inside JupyterLab. This is a deliberate deviation from `frontend.md`, which targets standalone apps. |
| S4 | The API is the feature `student` of the **e2xgrader service in `core`**: FastAPI behind `jupyter-server-proxy`, sharing `core`'s nbgrader plumbing with teacher mode; fetch and submit live in student's own `backend.py` ([`modes.md`](modes.md) MD2, MD3, MD7; teacher-mode D13). | One service for all modes, and nbgrader contained in `backend.py` modules. A local service is needed in any case, because fetching and submitting copy files into and out of the workspace. |
| S5 | Exchanges are behind an **`ExchangeBackend` contract** in `core`, shared by student and teacher mode. The nbgrader exchange is the first implementation; an API-based e2x exchange service (similar to ngshare, with permissions from e2x-hub-rbac) is planned. | Swap the exchange without touching either UI. |
| S6 | **The exchange enforces the rules**: size and time limits, deadline, late policy. The UI only shows them. | One place for the rules. Note: nbgrader's file-system exchange cannot truly block a submission (students can write to the inbound folder), so there the block is UI-only. |
| S7 | **Submitting is never blocked by checks.** A submission is an upload, limited only by the exchange. Validation, if offered later, is optional and never in the way. | A failed or slow check must not cost a student their submission. |
| S8 | Students may **resubmit**. After the deadline, each assignment either **allows** late submissions (marked late) or **blocks** them. The teacher sets this per assignment. | Both policies are in use. |
| S9 | Every submission returns a **receipt** from the exchange (`id`, `timestamp`, `late`, optional `digest`). It is stored with the submission and can be shown again later. | Proof of submission for students, independent of the exchange behind it. Replaces the old `…_hashcode.html` file. |
| S10 | **Personalized assignments** (a different version per student) are an exchange feature and invisible to students: for them it is just "get my assignment". | Keeps the student API simple. |
| S11 | **The frontend only knows the API.** Course metadata, policies and limits come from the API; backends resolve them from their sources (nbgrader config today, the hub or the exchange service later). | Untangles configuration. nbgrader's config becomes one source among several. |
| S12 | **Fetching never overwrites** an existing assignment folder: the API answers `409`. | Students never lose work by accident, and a reset can be added later as its own operation (§5). |

## 3. Workflow

### 3.1 Assignments view

- **Header:** the course title.
- **One row per assignment:** name, due date ("due in 2 days", "overdue"),
  status, and **exactly one primary action**:

  | State | Primary action |
  |---|---|
  | Released, not fetched | **Get assignment** |
  | Fetched | **Open** (opens its notebooks in JupyterLab) |
  | Feedback available | **Get feedback**, then **View feedback** |

- **Empty state:** "No assignments have been released in *course* yet."
- **Detail view** of an assignment: its notebooks, the submit action and the
  submission history.

### 3.2 Submitting

Submitting is a deliberate step, from the notebook toolbar or the assignment's
detail view. It is **never offered in the list** next to *Get assignment*.

1. A confirmation dialog lists the files that will be submitted. With unsaved
   changes it offers **Save and submit**.
2. After the deadline:
   - late submissions **allowed**: a warning that the submission will be late;
   - late submissions **blocked**: the action is disabled, with the reason.
3. On success the student sees the **receipt**: time, "late" if it was late,
   and the digest if the exchange provides one. Depending on the assignment's
   `after_submit` setting this is a normal confirmation or a full-screen exit
   screen (§5).
4. On failure the student's files stay untouched and the error is shown in
   plain words (the problem `detail`).

### 3.3 History and feedback

The detail view lists every submission: time, "late" marker, receipt, and its
feedback state (none / available → **Get feedback** / fetched → **View
feedback**).

## 4. API (first draft)

Conventions as in [`teacher-mode.md`](teacher-mode.md) §4.1: problem+json
errors, XSRF check, `actions` on every resource. `context` is `core`'s endpoint
(`{base_url}e2xgrader/api/v1/context`); the others are under
`{base_url}e2xgrader/api/v1/student/` ([`modes.md`](modes.md) MD4).

| Endpoint | Purpose |
|---|---|
| `GET /context` | Course (`id`, `title`, `writable`), versions; core's endpoint, defined in [`teacher-m3b-api-foundation.md`](teacher-m3b-api-foundation.md) §2.1 (no `actions`, see §2.2 there) |
| `GET /assignments` | Per assignment: `id`, `duedate`, `late_submissions` (`allowed` / `blocked`), `after_submit` (`confirm` / `exit_screen`), `state` (`released` / `fetched`), notebook paths, latest submission, `actions` (`fetch`, `submit`, `fetchFeedback`) |
| `POST /assignments/{id}/fetch` | First fetch. `409` if the assignment is already in the workspace (S12) |
| `GET /assignments/{id}/submissions` | History: `id`, `timestamp`, `late`, receipt, `feedback` (`none` / `available` / `fetched`), feedback paths |
| `POST /assignments/{id}/submissions` | Submit. `201` with the receipt. Errors from the exchange, e.g. `409` deadline passed and blocked, `413` too large |
| `POST /assignments/{id}/submissions/{sid}/feedback` | Fetch the feedback; returns the paths to open |

*Open* and *View feedback* are frontend actions: the API returns workspace
paths and JupyterLab opens them. The API returns the **effective** values of
settings such as `after_submit` and `late_submissions`; where they are
configured is up to the backend.

## 5. Deferred, but must stay possible

- **Reset (refetch).** Needed for all three reasons: the student broke or
  deleted files, the teacher released a corrected version, or the student wants
  to see the original again. Requirements so far:
  - whole assignment only, all or nothing;
  - the current files are kept as a **visible** backup, not deleted and not
    hidden (hidden files are bad for things meant for students);
  - students cannot delete folders in the JupyterLab UI without a terminal, so
    the view will probably have to offer deleting backups;
  - a newer release could be shown as "A new version is available", which
    needs a release version or time from the exchange.

  It will be its own endpoint (`POST /assignments/{id}/reset`); S12 keeps that
  possible.
- **Exit screen location.** Whether `after_submit` is set per assignment, per
  workspace or both is open. The student API already returns the effective
  value, so the UI does not depend on this decision.
- **Exams:** restricted exam notebooks and the exam workflow are on the
  roadmap, as the mode `student_exam` on top of student mode
  ([`modes.md`](modes.md) MD5). Receipts with digests (S9) and the exit screen are the parts already
  planned here.
- **Validation before submitting:** nice to have in the long run, never
  blocking (S7). Deferred in all modes for now ([`modes.md`](modes.md) §2).

## 6. Open questions

- **Q2** How personalized assignments are graded when versions differ in their
  cells (teacher side, see `teacher-mode.md`).
- **Q3** Whether the assignments view is a sidebar panel or a tab in the main
  area. In the classic Notebook it was a tab next to the file browser. Decided
  in S-M1's design note, from the workflow.

(Q1, where shared code lives, is settled by [`modes.md`](modes.md): in `core`.)

## 7. Milestones

They build on the service foundation in `core` from teacher-mode M1–M3 (proxy,
errors, XSRF/CSP, OpenAPI export). Each milestone starts with its design note.

| # | Milestone | Done when |
|---|---|---|
| S-M1 | Student feature skeleton: the feature `student`, `context`, `ExchangeBackend` contract with the nbgrader exchange | The assignments view shows the course, also with nothing released |
| S-M2 | Assignment list and fetch | Students can get and open assignments |
| S-M3 | Submitting with receipt, late policy, confirmation dialog | Students can submit and resubmit; receipts are shown |
| S-M4 | History and feedback | Students can get and view feedback per submission |
| S-M5 | Clean-up: remove our old assignment-list backend and frontend code (submit command, `core`'s Tornado routes), which stay in use until S-M3 replaces them. nbgrader's own UI is already off since teacher-mode M1. | Merged |
