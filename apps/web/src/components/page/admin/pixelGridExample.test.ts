import { describe, expect, it } from "vitest";
import { findingPixel, shareOnOnes } from "./pixelGridExample";

describe("the example pixel grid", () => {
  it("measures the farm's exact share on 1-pixels", () => {
    expect(Math.abs(shareOnOnes() - 0.493531515)).toBeLessThan(1e-9);
  });

  it("counts the 1-pixels for what to avoid and the 0-pixels for what is allowed", () => {
    expect(findingPixel("avoid")).toBe(1);
    expect(findingPixel("required")).toBe(0);
  });
});
