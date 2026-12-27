import { createTask } from "./api";
import type { AddTaskState } from "./types";
import { validateTaskInput } from "./validation";

export async function submitTask(prev: AddTaskState, formData: FormData): Promise<AddTaskState> {
  const title = String(formData.get("title") ?? "");
  const dueDate = String(formData.get("due_date") ?? "");
  const seq = prev.seq + 1;

  if (Object.keys(validateTaskInput({ title })).length > 0) {
    return { status: "invalid", title, dueDate, seq };
  }
  const result = await createTask({ title, due_date: dueDate === "" ? null : dueDate });
  switch (result.kind) {
    case "created":
      return { status: "created", title: "", dueDate: "", seq };
    case "invalid":
      return { status: "invalid", title, dueDate, seq };
    default:
      return { status: "failed", title, dueDate, seq };
  }
}
