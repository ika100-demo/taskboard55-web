import { logger } from "@/lib/logger";
import type { CreateResult, ListResult, Task, TaskInput } from "./types";

export const TASK_API_TIMEOUT_MS = 5000;

type Call = "GET /tasks" | "POST /tasks";

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.id === "number" &&
    Number.isInteger(t.id) &&
    typeof t.title === "string" &&
    (typeof t.due_date === "string" || t.due_date === null)
  );
}

function tasksUrl(): string | null {
  const base = process.env.TASK_API_URL;
  if (!base) {
    logger.error("TASK_API_URL is not set");
    return null;
  }
  return `${base.endsWith("/") ? base.slice(0, -1) : base}/tasks`;
}

function fail(call: Call, fields: { status?: number; error?: string }): void {
  logger.warn("task api unavailable", { call, ...fields });
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.name + ": " + err.message : "unknown error";
}

export async function listTasks(): Promise<ListResult> {
  const call = "GET /tasks";
  const url = tasksUrl();
  if (!url) return { ok: false };
  try {
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      fail(call, { status: res.status });
      return { ok: false };
    }
    const body: unknown = await res.json();
    if (!Array.isArray(body) || !body.every(isTask)) {
      fail(call, { status: res.status, error: "unexpected body" });
      return { ok: false };
    }
    return { ok: true, tasks: body };
  } catch (err) {
    fail(call, { error: errorText(err) });
    return { ok: false };
  }
}

export async function createTask(input: TaskInput): Promise<CreateResult> {
  const call = "POST /tasks";
  const url = tasksUrl();
  if (!url) return { kind: "unavailable" };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: input.title, due_date: input.due_date }),
      cache: "no-store",
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
    });
    if (res.status === 422) return { kind: "invalid" };
    if (res.status !== 201) {
      fail(call, { status: res.status });
      return { kind: "unavailable" };
    }
    const body: unknown = await res.json();
    if (!isTask(body)) {
      fail(call, { status: res.status, error: "unexpected body" });
      return { kind: "unavailable" };
    }
    return { kind: "created", task: body };
  } catch (err) {
    fail(call, { error: errorText(err) });
    return { kind: "unavailable" };
  }
}
