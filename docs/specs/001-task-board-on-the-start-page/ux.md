---
spec_id: 001-task-board-on-the-start-page
spec_hash: ff942380911e
---

# UX — 001 Task board on the start page

The start page `/` stops being the template's welcome page and becomes the task board. It has one screen, rendered on the server: a list of tasks with a form to add a task below it. No login and no other route. The layout (`SiteHeader`, `SiteFooter`, skip link, `HydrationMarker`) and the plain-CSS tokens and classes in `app/globals.css` stay as they are. The starter hero, the "What's included" cards and the "Get started" steps are removed from `/`.

## Flows

### F1 See the tasks

1. The person opens `/` without logging in or sending credentials. (AC-001.1)
2. The server fetches `GET /tasks` from `TASK_API_URL` on every request, with no caching. (AC-001.1, AC-001.7)
3. Outcome A: the API answers `200` with tasks. The "Tasks" section shows them as an ordered list in the order the API returns them (creation order). Each item shows its title, plus its due date when it has one. (AC-001.1, AC-001.7)
4. Outcome B: the API answers `200 []`. The section shows "No tasks yet." instead of the list. (AC-001.1)
5. Outcome C: the API is unreachable, takes longer than 5 s, answers `503` or any status other than `200`, or sends a body that is not valid. The page still loads with status `200`, and the section shows "Tasks could not be loaded. Try again later." instead of the list. The "Add a task" form is still shown. (AC-001.5)

### F2 Add a task

1. Below the list, the person types a title ("Buy milk") in the Title field. They may also pick a date in the Due date field. (AC-001.2)
2. They press "Add task", or press Enter in either field. (AC-001.2)
3. The website checks the title in the browser and again on the server: `title.trim() !== ""` and length ≤ 200. If the title fails, go to F3. (AC-001.3)
4. While the request runs, the button reads "Adding…" and cannot be pressed. The fields keep their values. (AC-001.2)
5. The server sends `POST /tasks` with `{"title": "<as typed>", "due_date": "<YYYY-MM-DD>" | null}`. (AC-001.2)
6. On `201`: the list is fetched again and shows "Buy milk" (with its due date when given) as its last item. The page does not reload. If the empty text "No tasks yet." was showing, the list replaces it. Both fields are cleared and focus returns to Title for the next task. (AC-001.2, AC-001.7)
7. On `422`: go to F3, step 2. (AC-001.4)
8. On `503`, any other status, a timeout over 5 s or a connection error: go to F4. (AC-001.6)

### F3 Invalid title

1. The title is empty, only spaces, or longer than 200 characters. The website sends no `POST /tasks`. (AC-001.3)
2. "Enter a title of 1 to 200 characters." appears directly under the Title field. The field is marked invalid, and both fields keep what was typed, including a title over 200 characters. (AC-001.3, AC-001.4)
3. The person corrects the title and submits again (F2 step 2). When a later submit passes the check, the message goes away. (AC-001.3)

### F4 Task API unavailable when saving

1. A valid submit fails as described in F2 step 8. (AC-001.6)
2. "The task could not be saved. Try again later." appears under the "Add task" button. Both fields keep what was typed. Nothing is retried automatically. (AC-001.6)
3. The person can press "Add task" again. When the next submit starts, the message is removed. (AC-001.6)

## Screens

### S1 Task board: route `/` (`app/page.tsx`)

Purpose: show every task and let a person add one. (AC-001.1 to AC-001.7)

```
+--------------------------------------------------------------+
| [T] taskboard55-web                    Health  Ready  Metrics |  SiteHeader (unchanged)
+--------------------------------------------------------------+
|  Task board                                         (h1)      |
|  Note a task and find it again later.               (lead)    |
|                                                               |
|  Tasks                                              (h2)      |
|  +---------------------------------------------------------+  |
|  | A                                    Due 2027-04-30     |  |
|  |---------------------------------------------------------|  |
|  | B                                                       |  |
|  +---------------------------------------------------------+  |
|    or: "No tasks yet."                                        |
|    or: "Tasks could not be loaded. Try again later."          |
|                                                               |
|  Add a task                                         (h2)      |
|  +---------------------------------------------------------+  |
|  | Title                                                   |  |
|  | [______________________________________________]        |  |
|  | Enter a title of 1 to 200 characters.   (when invalid)  |  |
|  | Due date (optional)                                     |  |
|  | [ yyyy-mm-dd ]                                          |  |
|  | [ Add task ]                                            |  |
|  | The task could not be saved. Try again later. (on fail) |  |
|  +---------------------------------------------------------+  |
+--------------------------------------------------------------+
| SiteFooter (unchanged)                                        |
+--------------------------------------------------------------+
```

Elements, in order:

1. `<main id="main-content">`. Every page renders this landmark; keep it.
2. Page head (`section-head`): h1 "Task board" in the `section-title` style, then a `lead` line "Note a task and find it again later." (AC-001.1)
3. Section "Tasks" (`<section class="section" aria-labelledby="tasks-title">`, h2 `id="tasks-title"` "Tasks"). Its content depends on the list state:
   - Tasks: an `<ol>` (class `task-list`), one `<li>` per task in API order. Each item shows:
     - the title, as plain text exactly as stored. Long titles wrap with `overflow-wrap: anywhere`.
     - for a task with a due date, the visible label "Due" and then `<time dateTime="2027-04-30">2027-04-30</time>`. The date is shown exactly as the API sends it, with no locale formatting.
     - for a task without a due date, nothing more: no "Due" label and no placeholder text.
     (AC-001.1, AC-001.2, AC-001.7)
   - Empty: a `<p>` "No tasks yet." with no `<ol>`. (AC-001.1)
   - Load failed: a `<p role="alert">` "Tasks could not be loaded. Try again later." with no `<ol>`. (AC-001.5)
4. Section "Add a task" (`<section class="section" aria-labelledby="add-title">`, h2 `id="add-title"` "Add a task"). It holds a `<form noValidate>` in a card-style panel (reuse the `.card` look without its hover lift), posted through a server action. (AC-001.2 to AC-001.4, AC-001.6)
   - Label "Title" and `<input type="text" name="title" id="task-title" autocomplete="off">`. Do not set `required` or `maxLength`: the browser must not block or cut the input, because the website's own message has to appear and an overlong title has to stay as typed. (AC-001.2, AC-001.3)
   - Field error slot `id="task-title-error"` under the input. It is empty unless the title is invalid. (AC-001.3, AC-001.4)
   - Label "Due date (optional)" and `<input type="date" name="due_date" id="task-due">`. An empty input is sent as `null`. (AC-001.2)
   - `<button type="submit" class="btn btn-primary">` "Add task". While the request runs it reads "Adding…" with `aria-disabled="true"`, and further presses are ignored. (AC-001.2)
   - Form message slot `id="task-form-error"` under the button. It is empty unless the save failed. (AC-001.6)

Reuses: `RootLayout` with `SiteHeader`, `SiteFooter`, the skip link and `HydrationMarker`. CSS classes `section`, `section-head`, `section-title`, `lead`, `btn btn-primary`, the `.card` surface, the `:focus-visible` ring, and the tokens `--surface`, `--border`, `--muted`, `--radius`, `--s-*`. New styles go in `app/globals.css` and only add classes:
- `task-list`: bordered surface rows, with the due date right-aligned in `--muted`.
- form field styles: label above the input, inputs at least 2.75 rem tall.
- `field-error` and `form-error`: an error colour with a leading "⚠" glyph marked `aria-hidden`, so the meaning never depends on colour alone.

The client part is limited to the form (`"use client"` for `useActionState` and pending state). The list stays a Server Component.

## States

### S1 Task board: list area

| State | What the person reads | Criteria |
|---|---|---|
| Loading | No separate loading screen. The list is rendered on the server before the page is sent, which takes at most about 5 s because of the API timeout. | AC-001.7 |
| Empty | "No tasks yet." | AC-001.1 |
| Error | "Tasks could not be loaded. Try again later." The form stays usable. | AC-001.5 |
| Success | The tasks, in creation order: each title, plus "Due YYYY-MM-DD" when a due date is set. | AC-001.1, AC-001.7 |

### S1 Task board: add-task form

| State | What the person reads | Criteria |
|---|---|---|
| Empty (initial) | The "Title" field is blank, "Due date (optional)" is blank, the button reads "Add task", and no message shows. | AC-001.2 |
| Loading (submitting) | The button reads "Adding…" and cannot be pressed. The typed values stay visible. | AC-001.2 |
| Error: invalid title (browser check or API `422`) | "Enter a title of 1 to 200 characters." under the Title field. The values stay as typed. The API's own `msg` text is never shown. | AC-001.3, AC-001.4 |
| Error: save failed (`503`, other status, invalid body, timeout, connection error) | "The task could not be saved. Try again later." under the button. The values stay as typed. | AC-001.6 |
| Success (`201`) | The new task is the last item in the list. Both fields are blank again and no message shows. A visually hidden status reads "Task added." for screen readers. | AC-001.2 |

## Accessibility

- Headings: one h1 "Task board", then h2 "Tasks" and h2 "Add a task", in that order. No levels are skipped. Each section is a named region through `aria-labelledby`.
- Landmarks: banner (`SiteHeader`), Primary navigation, `main#main-content` (the skip link target), contentinfo (`SiteFooter`).
- List semantics: tasks are an `<ol>`, so screen readers announce the count and the order. Each due date is a `<time dateTime>` preceded by the visible word "Due".
- Keyboard order: skip link, then brand link, then Health, Ready, Metrics, then Title, then Due date, then "Add task". List items are not focusable. Enter in either field submits the form.
- Focus after each action:
  - Success: focus moves to the cleared Title field.
  - Invalid title (browser check or `422`): focus moves to the Title field, so the person can correct it at once.
  - Save failed: focus stays on the "Add task" button so the person can retry with one key. The message is announced through `role="alert"`.
  - Page load: focus is not moved.
- Labels: each input has a visible `<label for>`: "Title" for `task-title` and "Due date (optional)" for `task-due`. The button's accessible name is its text, "Add task" (or "Adding…" while pending).
- Errors:
  - When the title is invalid, the Title input gets `aria-invalid="true"` and `aria-describedby="task-title-error"`. The error element has `role="alert"`, so it is announced.
  - The save-failed message `task-form-error` has `role="alert"`.
  - The list-load message has `role="alert"`.
  - The success status is a visually hidden `role="status"` (`aria-live="polite"`) element.
  - Errors never rely on colour alone: each message is written text in the error colour with a "⚠" glyph marked `aria-hidden`, and the invalid input also gets a thicker border.
- Contrast and motion: use the existing tokens, which meet AA in light and dark mode. Use the existing `:focus-visible` ring on inputs and the button. Add no new animation. `prefers-reduced-motion` is already handled globally.
