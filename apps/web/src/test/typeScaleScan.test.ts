import { describe, expect, it } from "vitest";
import { offendingFontSizes } from "./typeScaleScan";

describe("offendingFontSizes", () => {
  it("reports a bare number off the scale", () => {
    expect(offendingFontSizes("fontSize: 13.5")).toEqual([{ line: 1, value: 13.5 }]);
  });

  it("accepts a size of the scale, bare or as a px string", () => {
    expect(offendingFontSizes("fontSize: 14")).toEqual([]);
    expect(offendingFontSizes('fontSize: "12px"')).toEqual([]);
  });

  it("reports a px string off the scale", () => {
    expect(offendingFontSizes('fontSize: "11px"')).toEqual([{ line: 1, value: 11 }]);
  });

  it("reports every number of a breakpoint object off the scale", () => {
    expect(offendingFontSizes("fontSize: { xs: 26, md: 32 }")).toEqual([
      { line: 1, value: 26 },
      { line: 1, value: 32 },
    ]);
  });

  it("ignores MUI's named sizes", () => {
    expect(offendingFontSizes('fontSize: "inherit"')).toEqual([]);
    expect(offendingFontSizes('<Icon fontSize="small" />')).toEqual([]);
  });

  it("reports the line of each offender", () => {
    const source = ["const a = {", "  fontSize: 14,", "  fontSize: 15,", "};"].join("\n");
    expect(offendingFontSizes(source)).toEqual([{ line: 3, value: 15 }]);
  });

  it("reads the size inside a font shorthand", () => {
    expect(offendingFontSizes('font: "800 10px/1.05 var(--font-heading)"')).toEqual([
      { line: 1, value: 10 },
    ]);
    expect(offendingFontSizes('font: "800 12px/1.05 var(--font-heading)"')).toEqual([]);
  });
});
