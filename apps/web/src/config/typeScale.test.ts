import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, sourceFiles } from "@/test/sourceFiles";
import { offendingFontSizes } from "@/test/typeScaleScan";

const SWEPT_PATHS = ["."];

const offendersIn = (srcPath: string, source: string) =>
  offendingFontSizes(source).map(({ line, value }) => `${srcPath}:${line} ${value}`);

describe("type scale", () => {
  it("has no font size off the scale anywhere in the web source", () => {
    const offenders = SWEPT_PATHS.flatMap((path) => sourceFiles(join(SRC, path))).flatMap(
      (file) => offendersIn(relative(SRC, file), readFileSync(file, "utf8"))
    );
    expect(offenders).toEqual([]);
  });

  it("scans a folder no earlier sweep named", () => {
    expect(offendersIn("hooks/useX.ts", "const sx = { fontSize: 15 };")).toEqual([
      "hooks/useX.ts:1 15",
    ]);
  });

  it("skips the PDF report and the test helpers by name", () => {
    const sources = sourceFiles(SRC).map((file) => relative(SRC, file));
    expect(sources.some((file) => file.startsWith("utils/report/"))).toBe(false);
    expect(sources.some((file) => file.startsWith("test/"))).toBe(false);
    expect(sources.length).toBeGreaterThan(50);
  });
});
