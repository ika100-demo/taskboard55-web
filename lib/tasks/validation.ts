import { TITLE_ERROR } from "./messages";

export type FieldErrors = Record<string, string>;

/** Shared by the client form and the server: no server imports here. */
export function validateTaskInput(body: Record<string, unknown>): FieldErrors {
  const title = body.title;
  if (typeof title !== "string" || title.trim() === "" || [...title].length > 200) {
    return { title: TITLE_ERROR };
  }
  return {};
}
