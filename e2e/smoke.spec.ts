import { expect, test } from "@playwright/test";

import { gotoHydrated } from "./hydration";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474). Open pages with gotoHydrated
// before filling or clicking: an input before hydration does a native submit and creates nothing.

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: "Task board" })).toBeVisible();
  await expect(page.getByText("Note a task and find it again later.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Tasks" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Add a task" })).toBeVisible();
});

test("the task list shows tasks or the empty text, never a load error @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  const tasks = page.getByRole("region", { name: "Tasks" });
  await expect(tasks.getByRole("alert")).toHaveCount(0);
  await expect(tasks.getByRole("list").or(tasks.getByText("No tasks yet."))).toBeVisible();
});

test("a task added through the form stays after a reload @smoke @writes", async ({ page }) => {
  const title = `smoke-${crypto.randomUUID()}`;
  await gotoHydrated(page, "/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: /add/i }).click();
  const tasks = page.getByRole("region", { name: "Tasks" });
  await expect(tasks.getByRole("listitem").last()).toContainText(title);
  await page.reload();
  await expect(page.getByRole("region", { name: "Tasks" }).getByText(title)).toBeVisible();
});
