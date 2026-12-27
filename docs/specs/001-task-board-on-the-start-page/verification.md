# Verification — 001 Task board on the start page

**Commit:** 178f0c8 · **Base:** 9eb6d26 · **Trace:** 7/7 criteria named by tests (`tests/task-board.test.tsx`)

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/task-board.test.tsx::AC-001.1 shows A then B, A with due date 2027-04-30 and B without`, `::AC-001.1 shows 'No tasks yet.' instead of the list when there are none` | `app/page.tsx:10`, `app/_components/task-list.tsx:6-19`, `lib/tasks/api.ts:36-60` | The test asserts the order, A's date, no date on B, `GET ${API}/tasks`, and the empty text with no list. The request sends no credentials (`lib/tasks/api.ts:41-45`). |
| AC-001.2 | met | `tests/task-board.test.tsx::AC-001.2 POSTs title and null due_date ...`, `::AC-001.2 sends the picked due date and revalidates the list after 201`; end to end in `e2e/smoke.spec.ts` "a task added through the form stays after a reload @smoke @writes" | `lib/tasks/api.ts:62-89`, `lib/tasks/submit.ts:13-16`, `app/actions.ts:10`, `app/_components/task-form.tsx:25-31` | The tests assert the URL, the body with `null` or a date, a cleared form and `revalidatePath("/")`. The new item at the end of the list without a reload is asserted by the smoke `@writes` test (last listitem), as design.md "Test seams" says, because Vitest cannot run the RSC refresh. |
| AC-001.3 | met | `tests/task-board.test.tsx::AC-001.3 %s title shows the message ...` (empty, whitespace, 201 chars), `::AC-001.3 a 200-character title is accepted and sent`, `::AC-001.3 the server side rejects an invalid title without any POST` | `lib/tasks/validation.ts:8`, `app/_components/task-form.tsx:48-53,70-77`, `lib/tasks/submit.ts:10-12` | The tests assert the message, `aria-describedby` linking to it, the kept input, and zero fetch calls on the client and the server. |
| AC-001.4 | met | `tests/task-board.test.tsx::AC-001.4 shows the fixed title message and keeps the input` | `lib/tasks/api.ts:74`, `lib/tasks/submit.ts:17-18`, `app/_components/task-form.tsx:39,73-77` | The tests assert the fixed text, that the API's `msg` is not shown, and that the input is kept. |
| AC-001.5 | met | `tests/task-board.test.tsx::AC-001.5 %s renders the page with the load message ...` (503, 500, 404, bad body, connection error), `::AC-001.5 gives up after 5 seconds ...`; `e2e/home.spec.ts` "a load error replaces the list and the page still answers 200" | `lib/tasks/api.ts:4,44,46-58`, `app/_components/task-list.tsx:5` | The e2e test asserts status 200. The timeout is `AbortSignal.timeout(5000)`. |
| AC-001.6 | met | `tests/task-board.test.tsx::AC-001.6 %s shows the save message and keeps the input` (503, 500, 400, connection error), `::AC-001.6 gives up after 5 seconds ...` | `lib/tasks/api.ts:72-87`, `lib/tasks/submit.ts:19-20`, `app/_components/task-form.tsx:40,92-96` | The tests assert that the title and due date are kept and that one POST is sent (no retry). |
| AC-001.7 | met | `tests/task-board.test.tsx::AC-001.7 the page is dynamic and fetches GET /tasks on every render with no-store`, `::AC-001.7 a task the API lists shows up on a fresh render` | `app/page.tsx:7,10`, `lib/tasks/api.ts:43` | `force-dynamic`, two renders make two GETs, each `cache: "no-store"`. |

## Non-goals

The spec lists no non-goals. Nothing outside the spec was added. `SiteHeader`, `SiteFooter`, the navigation and the layout are unchanged: the `app/page.tsx` diff replaces only the template hero with the board, as ux.md asks, and `globals.css` only adds rules. ✔

## Deviations from the plan

- `contract/001-persistent-tasks-in-postgres-with-a-web.json`, `docs/backlog.md` and `docs/specs/001-.../{spec,plan,design,ux}.md` are in no task's `files`. Acceptable: `/component:spec --from-plan`, `cplat spec index` and the spec/plan steps generate them.
- `docs/backlog.md` shows status `approved` while spec.md says `building`. Acceptable: the generated index is refreshed later in the build.
- The "⚠" glyph is CSS `content: "⚠ " / ""` and not an `aria-hidden` span as ux.md says. Acceptable: design.md decides this on purpose (the contract check compares exact text), and the glyph stays hidden from assistive technology.
- t2 was merged into t3 (noted in plan.md). Both tasks are `done: true`. Acceptable.
- Every ux.md screen and state is built: list, empty, load error, form idle, pending "Adding…" with `aria-disabled`, invalid, save failed, and the success status "Task added.".

## Contract

Matches design.md and the spec contract. `GET`/`POST` go to `${TASK_API_URL}/tasks` with a 5 s timeout and no retry. `422` maps to the fixed title message and every other status to unavailable. The title is sent untrimmed. `tests/contract/adapter.ts` is wired to `validateTaskInput` and `TaskForm`. ✔

**Result:** pass

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
