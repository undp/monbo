import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { offendingFontSizes } from "@/test/typeScaleScan";

const SWEPT_PATHS = [
  "config",
  "components/page/flow",
  "components/page/landing",
  "components/reusable",
  "components/reusable/Header",
  "components/reusable/Modals",
  "components/page/uploadData",
  "context",
  "components/page/polygonsValidation",
  "components/page/territorialAnalysis",
  "components/page/reportGeneration",
  "components/page/documentation",
];

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

const isSource = (file: string) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file);

const sourceFiles = (path: string): string[] => {
  if (!statSync(path).isDirectory()) return isSource(path) ? [path] : [];
  return readdirSync(path).flatMap((entry) => sourceFiles(join(path, entry)));
};

describe("type scale", () => {
  it("has no font size off the scale in the swept paths", () => {
    const offenders = SWEPT_PATHS.flatMap((path) => sourceFiles(join(SRC, path))).flatMap(
      (file) =>
        offendingFontSizes(readFileSync(file, "utf8")).map(
          ({ line, value }) => `${relative(SRC, file)}:${line} ${value}`
        )
    );
    expect(offenders).toEqual([]);
  });
});
