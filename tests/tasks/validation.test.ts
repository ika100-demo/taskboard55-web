import { describe, expect, it } from "vitest";
import { TITLE_ERROR } from "@/lib/tasks/messages";
import { validateTaskInput } from "@/lib/tasks/validation";

describe("validateTaskInput", () => {
  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
    ["201 characters", "x".repeat(201)],
    ["201 emoji", "😀".repeat(201)],
    ["a number", 5],
    ["null", null],
  ])("rejects %s", (_n, title) => {
    expect(validateTaskInput({ title })).toEqual({ title: TITLE_ERROR });
  });

  it("rejects a missing title", () => {
    expect(validateTaskInput({})).toEqual({ title: TITLE_ERROR });
  });

  it.each([
    ["1 character", "x"],
    ["200 characters", "x".repeat(200)],
    ["200 emoji (400 UTF-16 units)", "😀".repeat(200)],
    ["surrounding spaces", "  milk  "],
  ])("accepts %s", (_n, title) => {
    expect(validateTaskInput({ title })).toEqual({});
  });
});
