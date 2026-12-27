import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function stubList(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }))),
  );
}

describe("HomePage", () => {
  beforeEach(() => {
    vi.stubEnv("TASK_API_URL", "http://task-api.test");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("owns the main landmark the skip link targets", async () => {
    stubList(200, []);
    render(await HomePage());
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("keeps a single level-1 heading and ordered sections", async () => {
    stubList(200, []);
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Task board" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Tasks", "Add a task"]);
  });

  it("shows the tasks when the API answers 200", async () => {
    stubList(200, [{ id: 1, title: "Write report", due_date: null }]);
    render(await HomePage());
    const items = within(screen.getByRole("region", { name: "Tasks" })).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Write report");
  });

  it("shows the load error and keeps the form when the API answers 503", async () => {
    stubList(503, {});
    render(await HomePage());
    expect(within(screen.getByRole("region", { name: "Tasks" })).getByRole("alert")).toHaveTextContent(
      "Tasks could not be loaded. Try again later.",
    );
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });
});
