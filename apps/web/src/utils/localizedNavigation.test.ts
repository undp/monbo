import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

const isSource = (file: string) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file);

const sourceFiles = (path: string): string[] => {
  if (relative(SRC, path).split("\\").join("/") === "test") return [];
  if (!statSync(path).isDirectory()) return isSource(path) ? [path] : [];
  return readdirSync(path).flatMap((entry) => sourceFiles(join(path, entry)));
};

// A literal path hands the language to the NEXT_LOCALE cookie, which a page in
// another language or tab can differ from; navigations go through localizedPath.
const BARE_PATH_NAVIGATION = /router\.(?:push|replace)\(\s*["'`]\//g;

const bareNavigations = (srcPath: string, source: string) =>
  [...source.matchAll(BARE_PATH_NAVIGATION)].map(
    (match) => `${srcPath}:${source.slice(0, match.index).split("\n").length}`
  );

describe("localized navigation", () => {
  it("has no in-app navigation to a bare literal path", () => {
    const offenders = sourceFiles(SRC).flatMap((file) =>
      bareNavigations(relative(SRC, file), readFileSync(file, "utf8"))
    );
    expect(offenders).toEqual([]);
  });

  it("flags a literal path and not a localized one", () => {
    const source = [
      'router.push("/x");',
      "router.replace(`/${locale}/x`);",
      'router.push(localizedPath("/x", l));',
      "router.push(`${pathname}?${q}`);",
      "router.push(\n  '/y'\n);",
    ].join("\n");

    expect(bareNavigations("hooks/useX.ts", source)).toEqual([
      "hooks/useX.ts:1",
      "hooks/useX.ts:2",
      "hooks/useX.ts:5",
    ]);
  });
});
