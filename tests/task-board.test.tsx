import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const API = "http://task-api.test";
const TITLE_ERROR = "Enter a title of 1 to 200 characters.";
const SAVE_ERROR = "The task could not be saved. Try again later.";
const LOAD_ERROR = "Tasks could not be loaded. Try again later.";

type Reply = { status: number; body?: unknown } | "network-error" | "hang";
type Call = { url: string; method: string; body: unknown; init: RequestInit };

const calls: Call[] = [];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function stubApi(replies: { get?: Reply; post?: Reply }) {
  calls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init.method ?? "GET").toUpperCase();
      calls.push({ url, method, body: typeof init.body === "string" ? JSON.parse(init.body) : init.body, init });
      const reply = method === "POST" ? replies.post : replies.get;
      if (!reply) return Promise.reject(new Error("no stub for " + method));
      if (reply === "network-error") return Promise.reject(new TypeError("fetch failed"));
      if (reply === "hang") {
        return new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new Error("aborted")));
        });
      }
      return Promise.resolve(json(reply.status, reply.body));
    }),
  );
}

const TASKS = [
  { id: 1, title: "A", due_date: "2027-04-30" },
  { id: 2, title: "B", due_date: null },
];

async function renderPage() {
  const { default: HomePage } = await import("@/app/page");
  render(await HomePage());
}

async function renderForm(which: "submitTask" | "addTask" = "submitTask") {
  const { TaskForm } = await import("@/app/_components/task-form");
  const action =
    which === "addTask" ? (await import("@/app/actions")).addTask : (await import("@/lib/tasks/submit")).submitTask;
  render(<TaskForm action={action} />);
}

function titleInput() {
  return screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement;
}

function submitForm(title: string, due?: string) {
  fireEvent.change(titleInput(), { target: { value: title } });
  if (due) fireEvent.change(screen.getByLabelText("Due date (optional)"), { target: { value: due } });
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

beforeEach(() => {
  process.env.TASK_API_URL = API;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("AC-001.1 task list on the start page", () => {
  it("AC-001.1 shows A then B, A with due date 2027-04-30 and B without", async () => {
    stubApi({ get: { status: 200, body: TASKS } });
    await renderPage();
    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("A");
    expect(items[0]).toHaveTextContent("2027-04-30");
    expect(items[1]).toHaveTextContent("B");
    expect(items[1]).not.toHaveTextContent(/\d{4}-\d{2}-\d{2}/);
    expect(calls[0]).toMatchObject({ url: `${API}/tasks`, method: "GET" });
  });

  it("AC-001.1 shows 'No tasks yet.' instead of the list when there are none", async () => {
    stubApi({ get: { status: 200, body: [] } });
    await renderPage();
    expect(await screen.findByText("No tasks yet.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("AC-001.2 create a task", () => {
  it("AC-001.2 POSTs title and null due_date to TASK_API_URL/tasks and clears the form on 201", async () => {
    stubApi({ post: { status: 201, body: { id: 3, title: "Buy milk", due_date: null } } });
    await renderForm("addTask");
    submitForm("Buy milk");
    await waitFor(() => expect(calls.filter((c) => c.method === "POST")).toHaveLength(1));
    expect(calls[0].url).toBe(`${API}/tasks`);
    expect(calls[0].body).toEqual({ title: "Buy milk", due_date: null });
    await waitFor(() => expect(titleInput().value).toBe(""));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("AC-001.2 sends the picked due date and revalidates the list after 201", async () => {
    const { revalidatePath } = await import("next/cache");
    stubApi({ post: { status: 201, body: { id: 3, title: "Buy milk", due_date: "2027-05-01" } } });
    await renderForm("addTask");
    submitForm("Buy milk", "2027-05-01");
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toEqual({ title: "Buy milk", due_date: "2027-05-01" });
    await waitFor(() => expect(revalidatePath).toHaveBeenCalledWith("/"));
    await waitFor(() => expect(titleInput().value).toBe(""));
  });
});

describe("AC-001.3 client and server title validation", () => {
  it.each([
    ["empty", ""],
    ["whitespace-only", "   "],
    ["201 characters", "x".repeat(201)],
  ])("AC-001.3 %s title shows the message next to the field, keeps input, sends no POST", async (_n, title) => {
    stubApi({ post: { status: 201, body: { id: 9, title, due_date: null } } });
    await renderForm();
    submitForm(title);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(TITLE_ERROR);
    expect(titleInput().getAttribute("aria-describedby")).toBe(alert.id);
    expect(titleInput().value).toBe(title);
    expect(calls).toHaveLength(0);
  });

  it("AC-001.3 a 200-character title is accepted and sent", async () => {
    const title = "x".repeat(200);
    stubApi({ post: { status: 201, body: { id: 9, title, due_date: null } } });
    await renderForm();
    submitForm(title);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toEqual({ title, due_date: null });
  });

  it("AC-001.3 the server side rejects an invalid title without any POST", async () => {
    stubApi({ post: { status: 201, body: { id: 9, title: " ", due_date: null } } });
    const { submitTask } = await import("@/lib/tasks/submit");
    const { initialAddTaskState } = await import("@/lib/tasks/types");
    const fd = new FormData();
    fd.set("title", "   ");
    fd.set("due_date", "");
    const state = await submitTask(initialAddTaskState, fd);
    expect(state).toMatchObject({ status: "invalid", title: "   " });
    expect(calls).toHaveLength(0);
  });
});

describe("AC-001.4 API answers 422", () => {
  it("AC-001.4 shows the fixed title message and keeps the input", async () => {
    stubApi({ post: { status: 422, body: { detail: [{ loc: ["body", "title"], type: "value_error", msg: "api text" }] } } });
    await renderForm();
    submitForm("Buy milk");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(TITLE_ERROR);
    expect(screen.queryByText("api text")).not.toBeInTheDocument();
    expect(titleInput().value).toBe("Buy milk");
    expect(calls).toHaveLength(1);
  });
});

describe("AC-001.5 task list cannot be loaded", () => {
  it.each([
    ["503", { status: 503, body: { detail: "Task storage unavailable" } }],
    ["500", { status: 500, body: {} }],
    ["404", { status: 404, body: {} }],
    ["a non-array 200 body", { status: 200, body: { oops: true } }],
    ["a connection error", "network-error" as const],
  ])("AC-001.5 %s renders the page with the load message in place of the list", async (_n, reply) => {
    stubApi({ get: reply as Reply });
    await renderPage();
    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText("No tasks yet.")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("AC-001.5 gives up after 5 seconds and still renders the page", async () => {
    stubApi({ get: "hang" });
    await renderPage();
    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument();
  }, 15000);
});

describe("AC-001.6 task cannot be saved", () => {
  it.each([
    ["503", { status: 503, body: { detail: "Task storage unavailable" } }],
    ["500", { status: 500, body: {} }],
    ["400", { status: 400, body: {} }],
    ["a connection error", "network-error" as const],
  ])("AC-001.6 %s shows the save message and keeps the input", async (_n, reply) => {
    stubApi({ post: reply as Reply });
    await renderForm();
    submitForm("Buy milk", "2027-05-01");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(SAVE_ERROR);
    expect(titleInput().value).toBe("Buy milk");
    expect((screen.getByLabelText("Due date (optional)") as HTMLInputElement).value).toBe("2027-05-01");
  });

  it("AC-001.6 gives up after 5 seconds and shows the save message", async () => {
    stubApi({ post: "hang" });
    await renderForm();
    submitForm("Buy milk");
    expect(await screen.findByText(SAVE_ERROR, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(titleInput().value).toBe("Buy milk");
    expect(calls).toHaveLength(1);
  }, 15000);
});

describe("AC-001.7 list is never cached", () => {
  it("AC-001.7 the page is dynamic and fetches GET /tasks on every render with no-store", async () => {
    stubApi({ get: { status: 200, body: TASKS } });
    const mod = await import("@/app/page");
    expect(mod.dynamic).toBe("force-dynamic");
    await mod.default();
    await mod.default();
    const gets = calls.filter((c) => c.method === "GET");
    expect(gets).toHaveLength(2);
    for (const g of gets) expect(g.init.cache).toBe("no-store");
  });

  it("AC-001.7 a task the API lists shows up on a fresh render", async () => {
    stubApi({ get: { status: 200, body: [{ id: 7, title: "Persisted", due_date: null }] } });
    await renderPage();
    expect(await screen.findByText("Persisted")).toBeInTheDocument();
  });
});
