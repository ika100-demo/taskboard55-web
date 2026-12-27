---
spec_id: 001-task-board-on-the-start-page
shape: web-nextjs
spec_hash: ff942380911e
summary: Server-rendered task board on / that lists tasks from the Task API and adds tasks through a server action
tasks:
- id: t1
  title: Task API client, shared title validation and submit logic
  files: [lib/tasks/types.ts, lib/tasks/messages.ts, lib/tasks/validation.ts, lib/tasks/api.ts, lib/tasks/submit.ts, tests/tasks/validation.test.ts,
    tests/tasks/api.test.ts, tests/tasks/submit.test.ts, docs/env-vars.md]
  covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
  parallel_safe: true
  depends_on: []
  done: true
- id: t3
  title: Start page becomes the task board; starter tests and smoke tests updated
  files: [app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts,
    e2e/smoke.spec.ts, app/actions.ts, app/_components/task-list.tsx, app/_components/task-form.tsx, app/globals.css, tests/task-list.test.tsx,
    tests/task-form.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts]
  covers: [AC-001.1, AC-001.2, AC-001.5, AC-001.7, AC-001.3, AC-001.4, AC-001.6]
  parallel_safe: true
  depends_on: [t1]
  done: true
---

# Plan — 001 Task board on the start page

The interfaces, the rendered DOM and the test seams are in [design.md](design.md). The UX is in [ux.md](ux.md). The tasks run one after another because each one imports what the previous one creates.

## t1 — Task API client, shared title validation and submit logic

**Files:** lib/tasks/types.ts, lib/tasks/messages.ts, lib/tasks/validation.ts, lib/tasks/api.ts, lib/tasks/submit.ts, tests/tasks/validation.test.ts, tests/tasks/api.test.ts, tests/tasks/submit.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** the framework-free core. A client for `GET /tasks` and `POST /tasks` that never throws and maps every failure to one result. The title check that both the client and the server use. `submitTask`, which turns form data into an `AddTaskState`.

**Implementation notes:**
- Types, messages and signatures follow design.md exactly. `initialAddTaskState` lives in `types.ts`.
- `validation.ts` imports nothing from the server, because the client form imports it. The title is invalid when it is missing or not a string, when `title.trim() === ""`, or when `[...title].length > 200` (code points).
- `api.ts` reads `process.env.TASK_API_URL` on every call and strips one trailing `/`. When the variable is unset, the call returns `{ ok: false }` / `unavailable` and logs `logger.error("TASK_API_URL is not set")`.
- Both calls use `fetch` with `cache: "no-store"` and `signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS)`, and neither retries (AC-001.5, AC-001.6, AC-001.7).
- The response check is a hand-written type guard (`isTask`: integer `id`, string `title`, `due_date` a string or null), with no new dependency. `GET` succeeds only on `200` with an array of valid tasks. `POST` gives `201` with a valid task → `created`, `422` → `invalid`, anything else → `unavailable`.
- `POST` sends `{"title": <as typed>, "due_date": <value or null>}` with `Content-Type: application/json` (AC-001.2).
- Every failure is logged once with `logger.warn("task api unavailable", { call, status?, error? })`. Titles are never logged.
- `submitTask` reads `title` and `due_date` from FormData and maps `""` to `null`. It returns `invalid` without any fetch when validation fails (AC-001.3), and otherwise maps the `CreateResult` as design.md says. `seq` goes up by one on every call.
- Add a "Task API" table to `docs/env-vars.md`: `TASK_API_URL`, no default, base URL of the Task API (`http://taskboard55-api` in the cluster), server side only.

**Done when:** unit tests cover every row of the result tables in design.md (`200`, `200 []`, `503`, other status, invalid JSON, wrong shape, connection error, timeout, unset URL; `201`, `422`, `503`, `500`, `201` with a bad body). They also cover the validation boundaries (`""`, `"   "`, 1 character, 200 and 201 characters, and a 200-character emoji title is valid) and show that `submitTask` sends no fetch for an invalid title. `devbox run quality` is clean.

## t3 — Start page becomes the task board; starter tests and smoke tests updated

**Files:** app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts, app/actions.ts, app/_components/task-list.tsx, app/_components/task-form.tsx, app/globals.css, tests/task-list.test.tsx, tests/task-form.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.5, AC-001.7, AC-001.3, AC-001.4, AC-001.6
**Goal:** `/` renders the task board in place of the template hero, and the starter tests that expect the hero now describe the board.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`, then `async HomePage()` awaits `listTasks()` and renders `main#main-content` with h1 "Task board" (`section-title`) and the lead line. It then renders the "Tasks" section with `<TaskList result={...} />` and the "Add a task" section with `<TaskForm action={addTask} />` (AC-001.1, AC-001.5, AC-001.7). It sets no `revalidate` and does no caching.
- Delete `app/_components/feature-card.tsx` and `app/_components/icons.tsx`, which nothing uses any more.
- Rewrite `tests/page.test.tsx` to `render(await HomePage())` with `fetch` stubbed and `next/cache` mocked. It checks the main landmark id, the single h1 "Task board", the h2 order `["Tasks", "Add a task"]`, the list on `200`, the load error on `503`, and that the form is still there when the load fails.
- Rewrite `e2e/home.spec.ts`. It runs without the Task API (`TASK_API_URL` unset), so the page shows the load error. It checks: h1 "Task board" and the landmarks; the load error in place of the list with status `200` (AC-001.5); the form present; the friendly 404 (kept); no horizontal scroll at 375 px (kept). Drop the "Check health" link test. The health endpoint stays reachable through the header link "Health".
- `e2e/smoke.spec.ts`: keep the root-page check. Add a read-only `@smoke` test: the "Tasks" region shows a list or "No tasks yet." and no load error. Add an `@smoke @writes` test: after `gotoHydrated`, add the title `smoke-<uuid>`, then expect it as the last list item without a navigation, and after `page.reload()` expect it again (AC-001.2, AC-001.7). It creates only its own data.

**Done when:** the acceptance tests for AC-001.1, AC-001.2, AC-001.5 and AC-001.7 that render the page pass. `devbox run test` passes with the 80% coverage gate, `devbox run e2e` passes, and `devbox run quality` is clean.

**Merged from t2 — Task list, add-task form, server action and contract adapter** (t2 typecheck (tests/task-board.test.tsx:226 needs export const dynamic in app/page.tsx) and the page tests can only pass once t3 lands; the split was a mistake):

**Files:** app/actions.ts, app/_components/task-list.tsx, app/_components/task-form.tsx, app/globals.css, tests/task-list.test.tsx, tests/task-form.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6
**Goal:** the two UI parts and the server action, with the DOM, roles, focus and messages exactly as in design.md "Rendered DOM" and ux.md. Also the wiring that makes `tests/contract.test.ts` pass.

**Implementation notes:**
- `TaskList` is a Server Component without `"use client"`. Given `{ ok: true, tasks: [] }` it renders the empty text, given `{ ok: false }` the `role="alert"` load error, and otherwise an `ol.task-list` in the order received with `Due <time dateTime>` only when the task has a due date (AC-001.1, AC-001.5).
- `app/actions.ts` starts with `"use server"`. `addTask` calls `submitTask` and then `revalidatePath("/")` only on `created` (AC-001.2).
- `TaskForm` is `"use client"` and uses `useActionState(action, initialAddTaskState)` with controlled `title` and `dueDate` inputs. The `onSubmit` client check and the reaction to each new `seq` (clear and focus on `created`, error and focus on `invalid`, save error with focus left on the button on `failed`) follow design.md (AC-001.2, AC-001.3, AC-001.4, AC-001.6).
- Pending state: the button reads "Adding…" with `aria-disabled="true"`, and `onSubmit` ignores submits while pending. It is not `disabled`, which would drop focus.
- No `required` or `maxLength` on the title input, and `noValidate` on the form.
- The error slots render only while they hold a message. The `role="status"` slot is always rendered.
- `globals.css` only adds rules: a `--danger` token for light and dark mode with AA contrast on `--surface`, then `.task-list`, `.task-title` (`overflow-wrap: anywhere`), `.task-due` (`--muted`, right-aligned), `.task-form` (the `.card` surface without the hover lift), `.field`, inputs at least `2.75rem` tall with the existing `:focus-visible` ring, `[aria-invalid="true"]` with a thicker `--danger` border, `.field-error` and `.form-error` (`--danger`, `::before { content: "⚠ " / ""; }`), and `.visually-hidden`.
- `tests/contract/adapter.ts`:
  - `base()` returns `{ title: "Buy milk", due_date: null }`.
  - `validate(_, body)` returns `validateTaskInput(body)`.
  - `showResponse(_, response)` sets `process.env.TASK_API_URL`, stubs `fetch` to answer with `response`, renders `<TaskForm action={submitTask} />`, types "Buy milk", submits, waits for the `seq` reaction with `findBy`/`waitFor`, and returns `{ fields: { title: text of #task-title-error }, form: text of #task-form-error }`. It leaves out the keys whose element is absent, then unmounts and restores `fetch`.
- `tests/actions.test.ts` mocks `next/cache` and asserts that `revalidatePath("/")` runs on `created` only.

**Done when:** the acceptance tests for AC-001.3, AC-001.4 and AC-001.6 pass, along with the AC-001.1 and AC-001.5 tests that render `TaskList` directly. `devbox run test-fast` passes `tests/contract.test.ts` with all its cases, and `devbox run quality` is clean.

