"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { ADDED_STATUS, SAVE_ERROR, TITLE_ERROR } from "@/lib/tasks/messages";
import { initialAddTaskState } from "@/lib/tasks/types";
import type { AddTaskState } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validation";

export type TaskFormProps = {
  action: (prev: AddTaskState, fd: FormData) => Promise<AddTaskState>;
};

export function TaskForm({ action }: TaskFormProps) {
  const [state, formAction, pending] = useActionState(action, initialAddTaskState);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [clientInvalid, setClientInvalid] = useState(false);
  // The last seq whose outcome was shown; a new submit that passes the check dismisses the outcome of `dismissedSeq`.
  const [dismissedSeq, setDismissedSeq] = useState(0);
  const [seenSeq, setSeenSeq] = useState(0);
  const titleRef = useRef<HTMLInputElement>(null);

  if (state.seq !== seenSeq) {
    setSeenSeq(state.seq);
    if (state.status === "created") {
      setTitle("");
      setDueDate("");
    }
  }

  useEffect(() => {
    if (state.seq === 0) return;
    if (state.status === "created" || state.status === "invalid") titleRef.current?.focus();
  }, [state.seq, state.status]);

  const live = state.seq !== dismissedSeq;
  const titleInvalid = clientInvalid || (live && state.status === "invalid");
  const saveFailed = live && state.status === "failed";
  const added = live && state.status === "created";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (pending) {
      event.preventDefault();
      return;
    }
    if (Object.keys(validateTaskInput({ title })).length > 0) {
      event.preventDefault();
      setClientInvalid(true);
      titleRef.current?.focus();
      return;
    }
    setClientInvalid(false);
    setDismissedSeq(state.seq);
  }

  return (
    <form className="task-form" action={formAction} onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="task-title">Title</label>
        <input
          ref={titleRef}
          id="task-title"
          name="title"
          type="text"
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={titleInvalid ? "true" : undefined}
          aria-describedby={titleInvalid ? "task-title-error" : undefined}
        />
        {titleInvalid && (
          <p id="task-title-error" className="field-error" role="alert">
            {TITLE_ERROR}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="task-due">Due date (optional)</label>
        <input
          id="task-due"
          name="due_date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary" aria-disabled={pending ? "true" : undefined}>
        {pending ? "Adding…" : "Add task"}
      </button>
      {saveFailed && (
        <p id="task-form-error" className="form-error" role="alert">
          {SAVE_ERROR}
        </p>
      )}
      <p className="visually-hidden" role="status" aria-live="polite">
        {added ? ADDED_STATUS : ""}
      </p>
    </form>
  );
}
