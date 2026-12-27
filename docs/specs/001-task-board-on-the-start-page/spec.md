---
spec_id: 001-task-board-on-the-start-page
title: Task board on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard55-gitops:001-persistent-tasks-in-postgres-with-a-web
---

# 001 — Task board on the start page

## Problem

The Task API keeps tasks in its memory. Every restart or new deployment loses them, and two replicas would each show a different board. The only way to use the board is to call the API directly, because the freshly created website has no features yet. People who want to note a task and find it again later have no usable board today. This spec keeps tasks in a Postgres database and gives the website a task board where people can see and create tasks.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-with-a-web` in `ika100-demo/taskboard55-gitops` for `taskboard55-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks "A" (due `2027-04-30`) and "B" (no due date) exist, when a person opens the website's start page without logging in or sending any credentials, then the page shows a task list with "A" and "B" in creation order, "A" with its due date shown as `2027-04-30` and "B" with no due date; given no tasks exist, the page shows the text "No tasks yet." instead of the list.
- **AC-001.5** Given a person on the website's start page who has not logged in or sent any credentials, when they enter the title "Buy milk", optionally a due date, and submit the form, then the page shows "Buy milk" (with its due date when given) at the end of the task list without the person reloading the page, the form is cleared, and `GET /tasks` of the Task API lists the new task.
- **AC-001.6** Given a person on the website's start page, when they submit the form with an empty or whitespace-only title or a title longer than 200 characters, then the page shows the message "Enter a title of 1 to 200 characters." next to the title field, keeps what they typed, and no task is created.
- **AC-001.7** Given the Task API (or its database) is unavailable, when a person opens the website's start page, then the page still loads and shows the message "Tasks could not be loaded. Try again later." in place of the list; when they submit the form in that state, the page shows "The task could not be saved. Try again later." and keeps what they typed.
- **AC-001.8** Given a task created through the website, when the website and the Task API are restarted, then the website's start page still shows that task.

### Contract

Provider `taskboard55-api`, consumer `taskboard55-web` (server side only). The website reaches the API at `TASK_API_URL` (`http://taskboard55-api` in every environment). No authentication, no CORS. All bodies are JSON (`Content-Type: application/json`).

Task object: `{"id": <integer, assigned by the API, increasing>, "title": <string>, "due_date": <"YYYY-MM-DD" string or null>}`.

| Call | Request | Success | Other answers |
|---|---|---|---|
| `GET /tasks` | none | `200`, JSON array of task objects in creation order (ascending `id`), `[]` when there are none | `503` `{"detail": "Task storage unavailable"}` when the database is unreachable |
| `POST /tasks` | `{"title": <string>, "due_date": <"YYYY-MM-DD" or null, optional>}`; unknown fields are ignored | `201`, the created task object | `422` validation error (see Errors); `503` `{"detail": "Task storage unavailable"}`, nothing stored |

Unchanged from the Task API's spec 001; the only addition is the `503` answer. `GET /health` and `GET /ready` keep their behaviour. No events.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard55-api
    consumers: [taskboard55-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard55-api
    consumers: [taskboard55-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard55-api
    consumers: [taskboard55-web]
```

Prose rules: a title must contain at least one non-whitespace character (the API answers `422` with `type` `value_error`; the website checks `title.trim() !== ""` before sending) and is stored as sent, not trimmed. `due_date` is a calendar date in `YYYY-MM-DD` form or `null`; the website sends the value of its date input (always that form) or `null` when the input is empty, and the API answers `422` otherwise. Past dates are accepted.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Try again later."}
  shown: {taskboard55-web: fixed}
```

The website never shows the API's `msg` text: on `422` from `POST /tasks` it shows its own fixed message "Enter a title of 1 to 200 characters." next to the title field and keeps the input. `503` from either call, any status the contract does not list (including other `4xx` and `5xx`), a body that is not the expected JSON, a connection error or a timeout is treated as unavailable: for `GET /tasks` the page shows "Tasks could not be loaded. Try again later." in place of the list, for `POST /tasks` it shows "The task could not be saved. Try again later." and keeps the input. The website's start page itself still answers `200` in these cases.

### Timeouts

- Website to `GET /tasks`: 5 seconds overall; on timeout or connection error the page renders with "Tasks could not be loaded. Try again later." No retry within the request.
- Website to `POST /tasks`: 5 seconds overall; on timeout or connection error "The task could not be saved. Try again later." No automatic retry (a retry could create a duplicate task); the person submits again.
- Task API to Postgres: connect timeout 3 seconds and statement timeout 3 seconds, so the API answers `503` within the website's 5 seconds when the database is down or slow; each request tries a fresh connection from the pool, so the API recovers without a restart once the database is back.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-with-a-web.json`, from plan `001-persistent-tasks-in-postgres-with-a-web` at `ika100-demo/taskboard55-gitops@321bdf2`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Try again later.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASK_API_URL=http://taskboard55-api`

### Notes for this repo

The browser talks only to the website (spec A3): the list is rendered on the server, the form posts through a server action or route handler; no CORS. TASK_API_URL is the in-cluster address of the Task API.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given the Task API at TASK_API_URL answers GET /tasks with [{"id": 1, "title": "A", "due_date": "2027-04-30"}, {"id": 2, "title": "B", "due_date": null}], when a person without credentials opens the start page /, then it shows a task list with "A" then "B", "A" with the due date 2027-04-30 and "B" with none; when GET /tasks answers [], the page shows "No tasks yet." instead of the list (system AC-001.4)
- **AC-001.2** Given the start page, when a person enters the title "Buy milk", optionally picks a due date in the date input, and submits, then the website's server sends POST /tasks to TASK_API_URL with {"title": "Buy milk", "due_date": "<YYYY-MM-DD>" or null} and, on 201, "Buy milk" (with its due date when given) appears at the end of the list without a page reload and the form is cleared (system AC-001.5)
- **AC-001.3** Given the start page, when a person submits an empty or whitespace-only title or one longer than 200 characters, then the page shows "Enter a title of 1 to 200 characters." next to the title field, keeps what was typed, and sends no POST /tasks (system AC-001.6)
- **AC-001.4** Given the Task API answers POST /tasks with 422, when a person submits the form, then the page shows "Enter a title of 1 to 200 characters." next to the title field and keeps what was typed (system AC-001.6)
- **AC-001.5** Given the Task API is unreachable, slower than 5 seconds, or answers GET /tasks with 503 or any status other than 200, when a person opens the start page, then the page loads with status 200 and shows "Tasks could not be loaded. Try again later." in place of the list (system AC-001.7)
- **AC-001.6** Given the Task API is unreachable, slower than 5 seconds, or answers POST /tasks with 503 or any status other than 201 and 422, when a person submits a valid form, then the page shows "The task could not be saved. Try again later." and keeps what was typed (system AC-001.7)
- **AC-001.7** Given a task the Task API lists, when the website is restarted and the start page is opened, then the page shows that task, because the list is fetched from GET /tasks on every request and never cached by the website (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-27 created from the system plan, with its criteria (spec 147)
- 2026-12-27 approved
- 2026-12-27 building
- 2026-12-27 done
