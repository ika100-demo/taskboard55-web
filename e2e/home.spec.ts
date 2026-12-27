import { expect, test } from "@playwright/test";

import { gotoHydrated } from "./hydration";

// The e2e app runs without TASK_API_URL, so the task list cannot load.

test("home page renders with its landmarks", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: "Task board" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toHaveAttribute("id", "main-content");
  await expect(page.getByRole("contentinfo")).toBeVisible();
});

test("a load error replaces the list and the page still answers 200", async ({ page }) => {
  const response = await gotoHydrated(page, "/");
  expect(response).not.toBeNull();
  expect(response?.status()).toBe(200);
  const tasks = page.getByRole("region", { name: "Tasks" });
  await expect(tasks.getByRole("alert")).toHaveText("Tasks could not be loaded. Try again later.");
  await expect(tasks.getByRole("list")).toHaveCount(0);
});

test("the add-task form is present", async ({ page }) => {
  await gotoHydrated(page, "/");
  const add = page.getByRole("region", { name: "Add a task" });
  await expect(add.getByLabel("Title")).toBeVisible();
  await expect(add.getByLabel("Due date (optional)")).toBeVisible();
});

test("unknown routes show the friendly 404", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "This page could not be found" })).toBeVisible();
});

test("the layout works on a phone without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await gotoHydrated(page, "/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
