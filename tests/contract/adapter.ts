// Project-owned: wires the contract check (tests/contract.test.ts) to the task form (spec 110).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";

import { TaskForm } from "@/app/_components/task-form";
import type { ContractAdapter } from "@/lib/contract/engine";
import { submitTask } from "@/lib/tasks/submit";
import { validateTaskInput } from "@/lib/tasks/validation";

export const adapter: ContractAdapter = {
  base: () => ({ title: "Buy milk", due_date: null }),
  validate: (_endpoint, body) => validateTaskInput(body),
  showResponse: async (_endpoint, response) => {
    process.env.TASK_API_URL = "http://task-api.test";
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify(response.body), {
            status: response.status,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      ),
    );
    try {
      render(createElement(TaskForm, { action: submitTask }));
      fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Buy milk" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      // Every outcome but "created" shows an alert; "created" shows the status text.
      await waitFor(() => {
        const alert = document.querySelector("#task-title-error, #task-form-error");
        const status = document.querySelector('[role="status"]');
        if (!alert && !status?.textContent) throw new Error("no outcome shown yet");
      });
      const field = document.getElementById("task-title-error")?.textContent;
      const form = document.getElementById("task-form-error")?.textContent;
      const fields: Record<string, string> = {};
      if (field != null) fields.title = field;
      return form != null ? { fields, form } : { fields };
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  },
};
