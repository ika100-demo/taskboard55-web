# taskboard55-web

Task board web UI

<!-- docs:features -->
## Features

- **See your tasks.** The start page (`/`, "Task board") lists your tasks in the order they were created. Each entry shows the title and, when one was set, the due date (for example `2027-04-30`). With no tasks, the page shows "No tasks yet." <!-- covers: AC-001.1 -->
- **Add a task.** The "Add a task" form has a Title field and an optional "Due date (optional)" field. "Add task" puts the new task at the end of the list without a page reload and clears the form. <!-- covers: AC-001.2 -->
- **Title check.** An empty or whitespace-only title, or one longer than 200 characters, shows "Enter a title of 1 to 200 characters." next to the title field. What you typed stays in the form and nothing is saved. <!-- covers: AC-001.3, AC-001.4 -->
- **Clear errors when the service is down.** If the tasks cannot be loaded, the page still opens and shows "Tasks could not be loaded. Try again later." instead of the list. <!-- covers: AC-001.5 -->
- **Failed saves keep your input.** If a task cannot be saved, the page shows "The task could not be saved. Try again later." and keeps what you typed, so you can submit again. <!-- covers: AC-001.6 -->
- **Always current.** The list is read fresh on every visit and is never cached, so a task you added is still there after the site restarts. <!-- covers: AC-001.7 -->
<!-- /docs:features -->

<!-- docs:usage -->
## Usage

1. Open the start page. The list under "Tasks" shows what you have noted so far, or "No tasks yet." <!-- covers: AC-001.1 -->
2. Under "Add a task", type a title (1 to 200 characters). Optionally pick a "Due date (optional)".
3. Select "Add task". The task appears at the end of the list, the form is cleared and "Task added." is announced. <!-- covers: AC-001.2 -->
4. If you see "Enter a title of 1 to 200 characters.", correct the title and submit again. <!-- covers: AC-001.3, AC-001.4 -->
5. If you see "Tasks could not be loaded. Try again later." or "The task could not be saved. Try again later.", wait a moment and try again. Your input stays in the form. <!-- covers: AC-001.5, AC-001.6 -->

The site reads and creates tasks through the Task API at the address in `TASK_API_URL` (see `docs/env-vars.md`); each call waits at most 5 seconds.
<!-- /docs:usage -->

Next.js (App Router) web app generated from the `web-nextjs` template of [`ika100/sdlc-foundry`](https://github.com/ika100/sdlc-foundry).

```bash
devbox shell
devbox run dev        # http://localhost:3000
devbox run quality    # eslint + tsc
devbox run test       # vitest + coverage
devbox run image-build
```

See `CLAUDE.md` for conventions and the full recipe list. Skeleton updates: `/platform:update`.
