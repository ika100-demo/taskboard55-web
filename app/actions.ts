"use server";

import { revalidatePath } from "next/cache";

import { submitTask } from "@/lib/tasks/submit";
import type { AddTaskState } from "@/lib/tasks/types";

export async function addTask(prev: AddTaskState, formData: FormData): Promise<AddTaskState> {
  const state = await submitTask(prev, formData);
  if (state.status === "created") revalidatePath("/");
  return state;
}
