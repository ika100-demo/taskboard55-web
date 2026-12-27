import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { createTask, listTasks, TASK_API_TIMEOUT_MS } from "@/lib/tasks/api";

const API = "http://task-api.test";
const TASK = { id: 3, title: "Buy milk", due_date: null };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

/** fetch hangs until its signal aborts; AbortSignal.timeout is shortened to 10 ms but its argument is recorded. */
function hangUntilTimeout() {
  const real = AbortSignal.timeout.bind(AbortSignal);
  const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => real(10));
  fetchMock.mockImplementation(
    (_u: string, init: RequestInit) =>
      new Promise((_res, rej) => {
        init.signal?.addEventListener("abort", () => rej(init.signal?.reason));
      }),
  );
  return spy;
}

beforeEach(() => {
  process.env.TASK_API_URL = API;
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
  error = vi.spyOn(logger, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("listTasks", () => {
  it("200 with tasks returns them in order, GET no-store with a signal", async () => {
    const tasks = [
      { id: 2, title: "B", due_date: null },
      { id: 1, title: "A", due_date: "2027-04-30" },
    ];
    fetchMock.mockResolvedValue(json(200, tasks));
    expect(await listTasks()).toEqual({ ok: true, tasks });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API}/tasks`);
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(warn).not.toHaveBeenCalled();
  });

  it("200 [] returns an empty list", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
  });

  it("strips one trailing slash from TASK_API_URL and reads it on every call", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json(200, [])));
    process.env.TASK_API_URL = `${API}/`;
    await listTasks();
    process.env.TASK_API_URL = "http://other.test";
    await listTasks();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([`${API}/tasks`, "http://other.test/tasks"]);
  });

  it.each([503, 500, 404])("status %i is unavailable and logged once with the status", async (status) => {
    fetchMock.mockResolvedValue(json(status, {}));
    expect(await listTasks()).toEqual({ ok: false });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("task api unavailable", expect.objectContaining({ call: "GET /tasks", status }));
  });

  it("invalid JSON is unavailable", async () => {
    fetchMock.mockResolvedValue(new Response("not json", { status: 200 }));
    expect(await listTasks()).toEqual({ ok: false });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an object", { oops: true }],
    ["an item without a title", [{ id: 1, due_date: null }]],
    ["a non-integer id", [{ id: 1.5, title: "A", due_date: null }]],
    ["a string id", [{ id: "1", title: "A", due_date: null }]],
    ["a missing due_date", [{ id: 1, title: "A" }]],
    ["a numeric due_date", [{ id: 1, title: "A", due_date: 5 }]],
    ["a null item", [null]],
  ])("a 200 body that is %s is unavailable", async (_n, body) => {
    fetchMock.mockResolvedValue(json(200, body));
    expect(await listTasks()).toEqual({ ok: false });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("a connection error is unavailable and never throws", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await listTasks()).toEqual({ ok: false });
    expect(warn).toHaveBeenCalledWith(
      "task api unavailable",
      expect.objectContaining({ call: "GET /tasks", error: expect.stringContaining("fetch failed") }),
    );
  });

  it("times out after TASK_API_TIMEOUT_MS", async () => {
    const timeout = hangUntilTimeout();
    expect(TASK_API_TIMEOUT_MS).toBe(5000);
    expect(await listTasks()).toEqual({ ok: false });
    expect(timeout).toHaveBeenCalledWith(5000);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("unset URL is unavailable, logs the error and sends no fetch", async () => {
    delete process.env.TASK_API_URL;
    expect(await listTasks()).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith("TASK_API_URL is not set");
  });
});

describe("createTask", () => {
  it("201 with a task is created; sends the JSON body untrimmed", async () => {
    fetchMock.mockResolvedValue(json(201, TASK));
    expect(await createTask({ title: " Buy milk ", due_date: "2027-05-01" })).toEqual({
      kind: "created",
      task: TASK,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API}/tasks`);
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({ title: " Buy milk ", due_date: "2027-05-01" });
  });

  it("sends a null due_date", async () => {
    fetchMock.mockResolvedValue(json(201, TASK));
    await createTask({ title: "Buy milk", due_date: null });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({ title: "Buy milk", due_date: null });
  });

  it("422 is invalid whatever its body", async () => {
    fetchMock.mockResolvedValue(json(422, { detail: [{ msg: "api text" }] }));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ kind: "invalid" });
  });

  it.each([503, 500, 400])("status %i is unavailable", async (status) => {
    fetchMock.mockResolvedValue(json(status, {}));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ kind: "unavailable" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("task api unavailable", expect.objectContaining({ call: "POST /tasks", status }));
  });

  it.each([
    ["a malformed task", json(201, { id: "x" })],
    ["invalid JSON", new Response("nope", { status: 201 })],
  ])("201 with %s is unavailable", async (_n, res) => {
    fetchMock.mockResolvedValue(res);
    expect(await createTask({ title: "x", due_date: null })).toEqual({ kind: "unavailable" });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("a connection error is unavailable and the title is not logged", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await createTask({ title: "secret-title", due_date: null })).toEqual({ kind: "unavailable" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-title");
  });

  it("times out after TASK_API_TIMEOUT_MS", async () => {
    const timeout = hangUntilTimeout();
    expect(await createTask({ title: "x", due_date: null })).toEqual({ kind: "unavailable" });
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("unset URL is unavailable and sends no fetch", async () => {
    delete process.env.TASK_API_URL;
    expect(await createTask({ title: "x", due_date: null })).toEqual({ kind: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith("TASK_API_URL is not set");
  });
});
