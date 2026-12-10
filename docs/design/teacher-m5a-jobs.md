# M5a: Background jobs and *Generate*

Design note for the first half of milestone M5 of
[`teacher-mode.md`](teacher-mode.md) (§8), building on M4
([`teacher-m4-assignments.md`](teacher-m4-assignments.md)).
Status: **draft, under review**.

**Done when:** a teacher can generate an assignment's student version from the
app. The request answers at once, and the app follows the job until it ends.
After a page reload the app still shows the running or last job and its log.

M5 is split in two (user decision): **M5a** builds the job machinery and
proves it with one real action, *Generate*; **M5b** adds the other workflow
actions (release, unrelease, collect, autograde, feedback) on it. Like M4,
the layout is provisional.

## 1. Workflow

**Who:** a teacher in a writable course who has written an assignment's
notebooks in `source/<name>/`.

1. **Generate:** *Generate* on a row starts a job and answers at once. The
   row shows *Generating…* (or *Waiting…* while another job runs first).
2. **Done:** when the job ends, the row shows *Generated* (or *Generate
   failed*) with *Show log*. The assignment list is reloaded, so everything
   read from disk is current.
3. **Log:** *Show log* opens a dialog with nbgrader's captured log and, if it
   failed, the error.
4. **Reload:** after a page reload, or in a second tab, the row shows the same
   job state.
5. **Again:** *Generate* can run again (nbgrader overwrites the student
   version). While a generate job for the assignment is waiting or running,
   *Generate* is disabled.
6. **Read-only course:** *Generate* is not shown (as for the other row
   buttons, M4 §1.5).

Not in M5a: release and the other workflow actions (M5b), cancelling a job, a
live log while the job runs, a list of all jobs.

## 2. Principles

- **The disk is the truth, jobs are transient.** What an assignment *is*
  (generated, released, collected) is always read from the course folders.
  A job only says what is happening now and what the last run logged. If the
  service restarts, jobs are lost, and only their logs with them.
- **One job at a time, for now** (user decision): one worker thread runs the
  jobs in the order they were started. Reasons: nbgrader's API logs through a
  shared logger (parallel runs would mix their logs), and the gradebook is
  SQLite (parallel writes can fail with "database is locked"). The API does
  not promise this order, so running jobs in parallel later changes only the
  runner (§3.1), not the API or the UI.
- **Jobs live in the service process** (D15), in memory. While a job runs,
  polling from an open tab keeps the server active; with the tab closed,
  JupyterHub's idle culler can stop the server and the job with it.

## 3. API

Teacher routes, under the feature prefix `/api/v1/teacher`.

### 3.1 Models

```jsonc
// Assignment (M4), one new field
{
  "name": "week-03",
  // …
  "generated": true,   // release/<name>/ exists
  "actions": { "update": true, "delete": false, "generate": true }
}

// Job
{
  "id": "5f0c…",                 // opaque
  "assignment": "week-03",
  "action": "generate",          // M5b adds more
  "status": "running",           // "queued" | "running" | "succeeded" | "failed"
  "created": "2026-12-11T09:14:03Z",
  "started": "2026-12-11T09:14:03Z",   // or null
  "finished": null                     // or the time it ended
}

// JobDetail = Job + the captured output
{ …, "log": "[INFO] …", "error": null }   // error: the traceback if failed
```

- `generated` comes from the disk, never from a job.
- `actions.generate`: the course is writable, and no generate job for the
  assignment is queued or running.
- The service keeps only the **latest job per assignment and action**: a new
  job replaces the previous one. So the list stays small without clean-up.
- `status` is `failed` when nbgrader reports failure (`success: false`) or
  the job raises.

### 3.2 Endpoints

| Method and path | Body | Answer | Problems |
|---|---|---|---|
| `POST /assignments/{name}/generate` | | `202` job | `404 assignment-not-found`, `409 job-already-running`, `403 course-read-only` |
| `GET /jobs` | | `200` `{ "jobs": [Job, …] }` | |
| `GET /jobs/{id}` | | `200` job detail | `404 job-not-found` |

- Checks (writable, exists, not already running) happen in the request, so
  their problems come back at once; nbgrader runs in the job.
- `GET /jobs` carries no logs, so polling it stays cheap. `GET /jobs/{id}` is
  for *Show log*. (teacher-mode §4 said the app polls `jobs/{id}`; polling
  the list instead finds jobs started in another tab or before a reload.)

## 4. Implementation

### 4.1 `teacher`: the job runner

`e2xgrader_teacher/service/jobs/` (MD7: only teacher needs jobs; it moves to
`core` if another mode does):

- `runner.py`, without nbgrader: `JobRunner.submit(assignment, action, work)`
  stores a queued job and hands `work` (a function returning nbgrader's result
  dict) to an executor. `jobs()`, `job(id)`, `is_active(assignment, action)`.
  A lock guards the store, since the worker thread updates it.
- **The one place that decides parallelism:** the executor,
  `ThreadPoolExecutor(max_workers=1)`. Running jobs in parallel later means
  changing it, and first giving each job its own log capture (or a
  subprocess) and handling gradebook contention.
- One runner per service process, through a cached FastAPI dependency (like
  `core`'s backend), so tests can replace it.
- Errors in teacher's `errors.py` (verb errors, MD7): `JobAlreadyRunning`
  (`Conflict`), `JobNotFound` (`NotFound`).
- `schemas.py` (`Job`, `JobDetail`, `JobCollection`), `router.py`.

### 4.2 `teacher`: generate

- `TeacherBackend.generate_assignment(name)` returns the work for the job
  after the request's checks (`require_writable()`, the assignment exists).
  The work calls `NbGraderAPI.generate_assignment(name)` with a fresh API
  object.
- `Assignment.generated`: whether `release/<name>/` exists (`folder()`, on a
  name from the `source/` listing).
- The `assignments` router gets `POST /{name}/generate`; `actions.py` gets
  the `generate` rule, which asks the runner whether a job is active.

### 4.3 `teacher-ui`

- `api/jobs.ts` (`jobAPI.fetchJobs`, `fetchJob`), `assignmentAPI.generate`.
- `hooks/jobs/`: `useJobs()` polls `GET /jobs` every second while a job is
  queued or running, and not otherwise (TanStack Query's `refetchInterval`
  as a function of the data). When a job it saw active has ended, it
  invalidates the assignments. `useJob(id)` for the log dialog.
  `useGenerateAssignment()` (the name goes to `mutate`) caches the queued job
  at once, so a job that ends before the next fetch is still seen ending, and
  invalidates the jobs, which starts the polling. One mutation serves every
  row: an error to *start* a job (e.g. `409` from another tab) shows once, in
  an alert above the table (user decision); a failed job shows in its row.
- `domain/jobs.ts`: status labels per action (*Generating…*, *Generated*, …),
  typed against the action and status unions.
- `AssignmentTable`: a *Generate* button before *Edit due date* (always
  there in a writable course, disabled while active, M4 §1.4), and a
  *Student version* column: the latest generate job's state, or without one
  *Generated* / *Not generated* from disk; with *Show log*. `JobLogDialog` shows the log and the error in a
  monospace block.

### 4.4 Tests

- `teacher`, runner: a job goes queued, running, succeeded; failure from the
  result dict and from an exception; one at a time (a second job waits);
  latest per assignment and action; `JobAlreadyRunning`. With work functions
  that block on an event, not with sleeps.
- `teacher`, backend against a temporary course: generate creates
  `release/<name>/`, `generated` follows it, read-only, missing assignment.
- `teacher`, routes with fakes: `202`, the problems, `GET /jobs` without logs,
  `GET /jobs/{id}`, `actions.generate`.
- `teacher-ui`: type check, build, `check:api-types`.
- **Manually:** §1 end to end, including a reload while a job runs (use a
  large assignment or a breakpoint), a failing generate (a broken notebook)
  and a read-only course.
- Runs **longer than 5 minutes** (M5's done criterion) are covered by design:
  the request answers with `202` at once, so the proxy's limit never applies.
  The end-to-end check comes with autograde in M5b.

### 4.5 Commits

1. This design note; teacher-mode D15 and §4 updated.
2. `teacher`: job runner, errors and tests.
3. `teacher`: `generate_assignment` and `Assignment.generated`, with tests.
4. `teacher`: generate and jobs routes, with tests; regenerated types.
5. `teacher-ui`: `jobAPI`, `useJobs`/`useJob` with polling,
   `useGenerateAssignment`.
6. `teacher-ui`: *Generate* and job state in the table.
7. `teacher-ui`: job log dialog.

## 5. To review

- **One job at a time** (§2): a long autograde (M5b) would make a generate
  wait. Revisit when it hurts; the change is local to the runner.
- **Log only at the end:** nbgrader's API returns the log when the job ends.
  A live log needs a subprocess, which also makes cancelling possible.
  Likely with autograde in M5b.
- **Jobs are lost on restart** (§2): only their logs; the assignment's state
  is on disk.
- **Two teachers on a shared course** each have their own service and runner,
  so their jobs can still run at the same time on the same gradebook. Out of
  scope for now.
