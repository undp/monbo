import { describe, expect, it } from "vitest";
import { newAnalysisRun } from "./analysisRun";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("newAnalysisRun", () => {
  it("holds a v4 id and the ISO instant", () => {
    const run = newAnalysisRun(new Date("2026-12-01T19:32:00Z"));
    expect(run.analyzedAt).toBe("2026-12-01T19:32:00.000Z");
    expect(run.id).toMatch(UUID_V4);
  });

  it("gives each run its own id", () => {
    expect(newAnalysisRun().id).not.toBe(newAnalysisRun().id);
  });
});
