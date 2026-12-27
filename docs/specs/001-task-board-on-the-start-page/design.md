# Design — 001 Task board on the start page

## Decisions

- The browser talks only to the website. The list is fetched in the Server Component `app/page.tsx` on every request (`export const dynamic = "force-dynamic"`, `fetch(..., { cache: "no-store" })`). The form posts through a server action. No route handler, no CORS, and `TASK_API_URL` never reaches the client bundle (AC-001.1, AC-001.2, AC-001.7).
- All Task API traffic goes through one server-only module, `lib/tasks/api.ts`. It returns tagged results and never throws, so every way the API can fail (connection error, a 5 s timeout through `AbortSignal.timeout(5000)`, a status the contract does not list, a body that is not the expected JSON) turns into one `unavailable` result. Nothing is retried (AC-001.5, AC-001.6).
- Title validation is one pure function, `lib/tasks/validation.ts`. The client form runs it before submit, and `submitTask` runs it again on the server before any `POST` (AC-001.3). Length counts Unicode code points (`[...title].length`), the way the API's pydantic does, so an emoji title is judged the same on both sides. The title is sent untrimmed.
- After a `201`, the server action calls `revalidatePath("/")`. Next.js then sends the re-rendered list with the action response, so the new task appears at the end of the list without a reload (AC-001.2). The form uses controlled inputs. It clears them only on `created` and keeps them on every other outcome (AC-001.3, AC-001.4, AC-001.6).
- `/api/ready` does not check the Task API. The page has to keep loading while the API is down (AC-001.5), and tying readiness to the API would take the website out of service instead.
- The "⚠" glyph in `field-error` and `form-error` is CSS `::before { content: "⚠" / ""; }` instead of an `aria-hidden` span, as the UX asked. The empty alt text hides it from assistive technology just as well, and the element's text content then equals the message exactly, which the contract check (`form === message`) requires.
- Error and status slots are rendered only when they hold a message (`role="alert"`), so `getByRole("alert")` finds exactly the message that applies.
- No ADR: every choice here is local to this feature.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `TaskInput`, `ListResult`, `CreateResult`, `AddTaskState` | new |
| `lib/tasks/messages.ts` | the fixed user-facing texts (below) | new |
| `lib/tasks/validation.ts` | `validateTaskInput` (shared by client and server) | new |
| `lib/tasks/api.ts` | `listTasks`, `createTask`: fetch to `TASK_API_URL`, 5 s timeout, response parsing (server only) | new |
| `lib/tasks/submit.ts` | `submitTask(prev, formData)`: FormData to validation to `createTask` to `AddTaskState` (server only, no Next imports) | new |
| `app/actions.ts` | `"use server"` `addTask`: `submitTask`, then `revalidatePath("/")` on `created` | new |
| `app/_components/task-list.tsx` | Server Component: list, empty text or load error | new |
| `app/_components/task-form.tsx` | `"use client"` form with `useActionState`, client check, pending, focus | new |
| `app/page.tsx` | async page: `listTasks()`, then `<TaskList>` and `<TaskForm action={addTask}>` | changed |
| `app/globals.css` | `--danger` token, `task-list`, `task-form`, `field`, `field-error`, `form-error`, `visually-hidden` | changed |
| `app/_components/feature-card.tsx`, `icons.tsx` | template hero parts, unused afterwards | deleted |
| `tests/contract/adapter.ts` | wires the contract check to `validateTaskInput` and `TaskForm` | changed |

## Contract

### Upstream (consumed): Task API at `TASK_API_URL`

Binding as in the spec's System context. How the website reads each answer:

| Call | Answer | Result |
|---|---|---|
| `GET {TASK_API_URL}/tasks` | `200` with a JSON array whose every item has `id` (number), `title` (string) and `due_date` (string or null) | `{ ok: true, tasks }` in the order received |
| | anything else: other status, a body that does not parse or does not match, a connection error, more than 5 s, `TASK_API_URL` unset | `{ ok: false }` |
| `POST {TASK_API_URL}/tasks`, body `{"title": <as typed>, "due_date": "<YYYY-MM-DD>" \| null}`, `Content-Type: application/json` | `201` with a valid task object | `{ kind: "created", task }` |
| | `422` (whatever its body) | `{ kind: "invalid" }` |
| | anything else, including `201` with a malformed body | `{ kind: "unavailable" }` |

`TASK_API_URL` is read on every call, and one trailing `/` is stripped. Every failure is logged once through `logger.warn("task api unavailable", { call: "GET /tasks" | "POST /tasks", status?: number, error?: string })`. Titles are never logged.

### Module interfaces

```ts
// lib/tasks/types.ts
export type Task = { id: number; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string | null };
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult = { kind: "created"; task: Task } | { kind: "invalid" } | { kind: "unavailable" };
export type AddTaskState = {
  status: "idle" | "created" | "invalid" | "failed";
  title: string;    // the values as submitted, echoed back (empty after "created")
  dueDate: string;  // "" when none
  seq: number;      // goes up by one on every completed submit, so the client reacts to repeated outcomes
};
export const initialAddTaskState: AddTaskState; // { status: "idle", title: "", dueDate: "", seq: 0 }

// lib/tasks/messages.ts
export const TITLE_ERROR = "Enter a title of 1 to 200 characters.";
export const SAVE_ERROR = "The task could not be saved. Try again later.";
export const LOAD_ERROR = "Tasks could not be loaded. Try again later.";
export const EMPTY_TEXT = "No tasks yet.";
export const ADDED_STATUS = "Task added.";

// lib/tasks/validation.ts  (no server imports: the client bundle uses it)
export type FieldErrors = Record<string, string>;
export function validateTaskInput(body: Record<string, unknown>): FieldErrors;
//   title missing, not a string, title.trim() === "" or [...title].length > 200 -> { title: TITLE_ERROR }; otherwise {}

// lib/tasks/api.ts
export const TASK_API_TIMEOUT_MS = 5000;
export function listTasks(): Promise<ListResult>;
export function createTask(input: TaskInput): Promise<CreateResult>;

// lib/tasks/submit.ts
export function submitTask(prev: AddTaskState, formData: FormData): Promise<AddTaskState>;
//   title = String(formData.get("title") ?? ""); dueDate = String(formData.get("due_date") ?? "")
//   invalid input       -> { status: "invalid", title, dueDate, seq+1 }  (no fetch)
//   created             -> { status: "created", title: "", dueDate: "", seq+1 }
//   invalid (422)       -> { status: "invalid", title, dueDate, seq+1 }
//   unavailable         -> { status: "failed",  title, dueDate, seq+1 }

// app/actions.ts
"use server";
export async function addTask(prev: AddTaskState, formData: FormData): Promise<AddTaskState>;

// app/_components/task-list.tsx
export function TaskList({ result }: { result: ListResult }): JSX.Element;

// app/_components/task-form.tsx
"use client";
export function TaskForm({ action }: { action: (prev: AddTaskState, fd: FormData) => Promise<AddTaskState> }): JSX.Element;

// app/page.tsx
export const dynamic = "force-dynamic";
export default async function HomePage(): Promise<JSX.Element>;
```

### Rendered DOM (what the tests query)

- `main#main-content`, then h1 "Task board" and `p.lead` "Note a task and find it again later."
- `section[aria-labelledby=tasks-title]`, h2 "Tasks", then one of:
  - `ol.task-list > li` per task. Each `li` holds `<span class="task-title">{title}</span>` and, only with a due date, `<span class="task-due">Due <time dateTime={d}>{d}</time></span>`.
  - `<p>No tasks yet.</p>`
  - `<p role="alert">Tasks could not be loaded. Try again later.</p>`
- `section[aria-labelledby=add-title]`, h2 "Add a task", then `form.task-form[noValidate]` with:
  - `label[for=task-title]` "Title", and `input#task-title[name=title][type=text][autocomplete=off]` without `required` or `maxLength`. When invalid it gets `aria-invalid="true"` and `aria-describedby="task-title-error"`.
  - `p#task-title-error.field-error[role=alert]`, holding exactly `TITLE_ERROR`, rendered only while the title is invalid.
  - `label[for=task-due]` "Due date (optional)", and `input#task-due[name=due_date][type=date]`.
  - `button[type=submit].btn.btn-primary` "Add task". While pending it reads "Adding…" with `aria-disabled="true"`, and submits are ignored.
  - `p#task-form-error.form-error[role=alert]`, holding exactly `SAVE_ERROR`, rendered only after a failed save.
  - `p.visually-hidden[role=status][aria-live=polite]`, always present, holding `ADDED_STATUS` after a `created` and empty otherwise.

### Client behaviour of `TaskForm`

- `onSubmit`: if pending, `preventDefault()`. Otherwise run `validateTaskInput({ title })`. When it fails, `preventDefault()`, show `TITLE_ERROR`, move focus to Title, and send nothing (AC-001.3). When it passes, clear any local error and the save message and let the action run.
- On a new `seq`: `created` clears both inputs, the messages and focuses Title. `invalid` shows `TITLE_ERROR` and focuses Title. `failed` shows `SAVE_ERROR` and leaves focus on the button. Inputs are controlled, so the typed values stay through `invalid` and `failed`.

## Test seams

- Acceptance tests run in Vitest. They stub `globalThis.fetch` (`vi.stubGlobal`), set `process.env.TASK_API_URL`, and mock `next/cache` (`vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))`) wherever `app/actions.ts` gets imported.
- The page renders through `render(await HomePage())`. Use fake timers or a never-resolving fetch that honours `signal` to drive the timeout.
- The form renders through `render(<TaskForm action={submitTask} />)` with fetch stubbed, which goes all the way to the HTTP layer without Next.
- "Without a reload" is proven by `addTask` returning `created` and calling `revalidatePath("/")` while the form never navigates. In a real deployment it is proven by the `@smoke @writes` test that t3 adds.
