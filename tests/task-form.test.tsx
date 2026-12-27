import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskForm } from "@/app/_components/task-form";
import type { AddTaskState } from "@/lib/tasks/types";

const TITLE_ERROR = "Enter a title of 1 to 200 characters.";
const SAVE_ERROR = "The task could not be saved. Try again later.";

function title() {
  return screen.getByRole("textbox", { name: "Title" }) as HTMLInputElement;
}

function submit(value: string) {
  fireEvent.change(title(), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

function fixedAction(status: AddTaskState["status"]) {
  return vi.fn(async (prev: AddTaskState, fd: FormData): Promise<AddTaskState> => ({
    status,
    title: status === "created" ? "" : String(fd.get("title")),
    dueDate: "",
    seq: prev.seq + 1,
  }));
}

describe("TaskForm", () => {
  it("renders an empty status slot and no error slots initially", () => {
    render(<TaskForm action={fixedAction("created")} />);
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(title()).not.toHaveAttribute("required");
  });

  it("blocks an empty title on the client, focuses Title and does not call the action", async () => {
    const action = fixedAction("created");
    render(<TaskForm action={action} />);
    submit("  ");
    expect(await screen.findByRole("alert")).toHaveTextContent(TITLE_ERROR);
    expect(title()).toHaveAttribute("aria-invalid", "true");
    expect(title()).toHaveFocus();
    expect(action).not.toHaveBeenCalled();
  });

  it("clears the inputs, announces and focuses Title on created, then drops the message on the next valid submit", async () => {
    const action = fixedAction("created");
    render(<TaskForm action={action} />);
    submit("Buy milk");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Task added."));
    expect(title().value).toBe("");
    await waitFor(() => expect(title()).toHaveFocus());
    submit("Another");
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  });

  it("shows the title error again for a repeated invalid answer and keeps the input", async () => {
    const action = fixedAction("invalid");
    render(<TaskForm action={action} />);
    submit("Buy milk");
    expect(await screen.findByRole("alert")).toHaveTextContent(TITLE_ERROR);
    expect(title().value).toBe("Buy milk");
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("alert")).toHaveTextContent(TITLE_ERROR);
  });

  it("shows the save error on failed and leaves focus on the button", async () => {
    render(<TaskForm action={fixedAction("failed")} />);
    const button = screen.getByRole("button", { name: "Add task" });
    button.focus();
    submit("Buy milk");
    expect(await screen.findByRole("alert")).toHaveTextContent(SAVE_ERROR);
    expect(title().value).toBe("Buy milk");
    expect(button).toHaveFocus();
  });

  it("shows Adding… with aria-disabled while pending and ignores a second submit", async () => {
    let release: (s: AddTaskState) => void = () => {};
    const action = vi.fn(() => new Promise<AddTaskState>((resolve) => (release = resolve)));
    render(<TaskForm action={action} />);
    submit("Buy milk");
    const busy = await screen.findByRole("button", { name: "Adding…" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).not.toBeDisabled();
    fireEvent.click(busy);
    expect(action).toHaveBeenCalledTimes(1);
    release({ status: "created", title: "", dueDate: "", seq: 1 });
    await screen.findByRole("button", { name: "Add task" });
  });
});
