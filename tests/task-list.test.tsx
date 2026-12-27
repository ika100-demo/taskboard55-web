import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TaskList } from "@/app/_components/task-list";

describe("TaskList", () => {
  it("renders tasks in the order received, with a due date only when set", () => {
    const { container } = render(
      <TaskList
        result={{
          ok: true,
          tasks: [
            { id: 2, title: "B", due_date: null },
            { id: 1, title: "A", due_date: "2027-04-30" },
          ],
        }}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("B");
    expect(items[0]).not.toHaveTextContent("Due");
    expect(items[1]).toHaveTextContent("Due 2027-04-30");
    expect(container.querySelector("time")).toHaveAttribute("datetime", "2027-04-30");
    expect(container.querySelector("ol.task-list")).not.toBeNull();
  });

  it("renders the empty text without a list", () => {
    render(<TaskList result={{ ok: true, tasks: [] }} />);
    expect(screen.getByText("No tasks yet.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("renders the load error as an alert", () => {
    render(<TaskList result={{ ok: false }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Tasks could not be loaded. Try again later.");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
