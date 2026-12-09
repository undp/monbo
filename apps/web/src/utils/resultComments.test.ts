import { describe, expect, it } from "vitest";
import { RESULT_COMMENT_MAX_LENGTH } from "@/config/constants";
import { withComment, withoutComment } from "./resultComments";

describe("withComment", () => {
  it("stores the text under the farm's ID without touching the others", () => {
    const before = { F02: "Otra" };

    expect(withComment(before, "F01", "Acta adjunta.")).toEqual({
      F02: "Otra",
      F01: "Acta adjunta.",
    });
    expect(before).toEqual({ F02: "Otra" });
  });

  it("drops the surrounding whitespace", () => {
    expect(withComment({}, "F01", "  Acta adjunta.  ")).toEqual({ F01: "Acta adjunta." });
  });

  it("deletes the comment when the text is only whitespace", () => {
    expect(withComment({ F01: "Antes", F02: "Otra" }, "F01", "   \n ")).toEqual({
      F02: "Otra",
    });
  });

  it("caps a long text", () => {
    const stored = withComment({}, "F01", "a".repeat(600)).F01;

    expect(stored).toHaveLength(RESULT_COMMENT_MAX_LENGTH);
    expect(RESULT_COMMENT_MAX_LENGTH).toBe(500);
  });
});

describe("withoutComment", () => {
  it("removes the farm's comment", () => {
    expect(withoutComment({ F01: "Antes", F02: "Otra" }, "F01")).toEqual({ F02: "Otra" });
  });

  it("returns the same object when the farm had none", () => {
    const comments = { F02: "Otra" };

    expect(withoutComment(comments, "F01")).toBe(comments);
  });
});
