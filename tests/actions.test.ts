import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { revalidatePath } from "next/cache";

import { addTask } from "@/app/actions";
import { initialAddTaskState } from "@/lib/tasks/types";

function form(title: string): FormData {
  const fd = new FormData();
  fd.set("title", title);
  fd.set("due_date", "");
  return fd;
}

function stubPost(status: number, body: unknown) {
  process.env.TASK_API_URL = "http://task-api.test";
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("addTask", () => {
  it("revalidates / after a created task", async () => {
    stubPost(201, { id: 1, title: "Buy milk", due_date: null });
    const state = await addTask(initialAddTaskState, form("Buy milk"));
    expect(state.status).toBe("created");
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it.each([
    ["invalid title", 201, { id: 1, title: " ", due_date: null }, " ", "invalid"],
    ["422", 422, {}, "Buy milk", "invalid"],
    ["503", 503, {}, "Buy milk", "failed"],
  ])("does not revalidate on %s", async (_n, status, body, title, expected) => {
    stubPost(status, body);
    const state = await addTask(initialAddTaskState, form(title));
    expect(state.status).toBe(expected);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
