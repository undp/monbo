import { describe, expect, it } from "vitest";
import { getCommaSeparatedUniqueTexts } from "./strings";

describe("getCommaSeparatedUniqueTexts", () => {
  it("drops empty values and duplicates, and sorts", () => {
    expect(
      getCommaSeparatedUniqueTexts(["banana", undefined, "apple", null, "banana", ""])
    ).toBe("apple, banana");
  });
});
