import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { submitTask } from "@/lib/tasks/submit";
import { initialAddTaskState, type AddTaskState } from "@/lib/tasks/types";

function form(title: string, due?: string): FormData {
  const fd = new FormData();
  fd.set("title", title);
  fd.set("due_date", due ?? "");
  return fd;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let fetchMock: ReturnType<typeof vi.fn>;
const prev: AddTaskState = { ...initialAddTaskState, seq: 4 };

beforeEach(() => {
  process.env.TASK_API_URL = "http://task-api.test";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(logger, "warn").mockImplementation(() => {});
  vi.spyOn(logger, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("submitTask", () => {
  it.each([
    ["empty", ""],
    ["whitespace", "   "],
    ["201 characters", "x".repeat(201)],
  ])("%s title is invalid with no fetch, echoing the values", async (_n, title) => {
    expect(await submitTask(prev, form(title, "2027-05-01"))).toEqual({
      status: "invalid",
      title,
      dueDate: "2027-05-01",
      seq: 5,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a missing title field is invalid with no fetch", async () => {
    expect(await submitTask(prev, new FormData())).toMatchObject({ status: "invalid", title: "", seq: 5 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("created clears the values and maps an empty due date to null", async () => {
    fetchMock.mockResolvedValue(json(201, { id: 1, title: "Buy milk", due_date: null }));
    expect(await submitTask(prev, form("Buy milk"))).toEqual({
      status: "created",
      title: "",
      dueDate: "",
      seq: 5,
    });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({ title: "Buy milk", due_date: null });
  });

  it("sends a picked due date", async () => {
    fetchMock.mockResolvedValue(json(201, { id: 1, title: "Buy milk", due_date: "2027-05-01" }));
    await submitTask(prev, form("Buy milk", "2027-05-01"));
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({ title: "Buy milk", due_date: "2027-05-01" });
  });

  it("a 200-character emoji title is sent", async () => {
    const title = "😀".repeat(200);
    fetchMock.mockResolvedValue(json(201, { id: 1, title, due_date: null }));
    expect(await submitTask(prev, form(title))).toMatchObject({ status: "created" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("422 is invalid and keeps the values", async () => {
    fetchMock.mockResolvedValue(json(422, {}));
    expect(await submitTask(prev, form("Buy milk", "2027-05-01"))).toEqual({
      status: "invalid",
      title: "Buy milk",
      dueDate: "2027-05-01",
      seq: 5,
    });
  });

  it.each([503, 500])("%i is failed and keeps the values", async (status) => {
    fetchMock.mockResolvedValue(json(status, {}));
    expect(await submitTask(prev, form("Buy milk", "2027-05-01"))).toEqual({
      status: "failed",
      title: "Buy milk",
      dueDate: "2027-05-01",
      seq: 5,
    });
  });

  it("seq goes up by one on every call", async () => {
    fetchMock.mockResolvedValue(json(503, {}));
    const a = await submitTask(initialAddTaskState, form("x"));
    const b = await submitTask(a, form("x"));
    expect([a.seq, b.seq]).toEqual([1, 2]);
  });
});
