export type Task = { id: number; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string | null };
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid" }
  | { kind: "unavailable" };
export type AddTaskState = {
  status: "idle" | "created" | "invalid" | "failed";
  /** The values as submitted, echoed back (empty after "created"). */
  title: string;
  /** "" when none. */
  dueDate: string;
  /** Goes up by one on every completed submit, so the client reacts to repeated outcomes. */
  seq: number;
};

export const initialAddTaskState: AddTaskState = { status: "idle", title: "", dueDate: "", seq: 0 };
