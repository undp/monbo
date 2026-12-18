import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SRC } from "@/test/sourceFiles";

type Version = [number, number, number];

const NODE_MAJOR = 24;
const WEB_ROOT = join(SRC, "..");

function parseVersion(text: string): Version {
  const [major, minor = "0", patch = "0"] = text.split(".");
  return [Number(major), Number(minor), Number(patch)];
}

function compare(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function format(version: Version): string {
  return version.join(".");
}

/** Oldest Node 24 release one alternative of an `engines.node` range admits. */
function minNode24OfAlternative(alternative: string, range: string): Version | null {
  const caret = /^\^(\d+(?:\.\d+){0,2})$/.exec(alternative);
  if (caret) {
    const version = parseVersion(caret[1]);
    return version[0] === NODE_MAJOR ? version : null;
  }
  const atLeast = /^>=\s*(\d+(?:\.\d+){0,2})$/.exec(alternative);
  if (atLeast) {
    const version = parseVersion(atLeast[1]);
    if (version[0] < NODE_MAJOR) return [NODE_MAJOR, 0, 0];
    return version[0] === NODE_MAJOR ? version : null;
  }
  throw new Error(`Unknown engines.node shape "${alternative}" in "${range}"`);
}

/** Oldest Node 24 release a range admits, or null when it excludes Node 24. */
export function minNode24(range: string): Version | null {
  const admitted = range
    .split("||")
    .map((alternative) => minNode24OfAlternative(alternative.trim(), range))
    .filter((version): version is Version => version !== null);
  if (admitted.length === 0) return null;
  return admitted.reduce((oldest, version) =>
    compare(version, oldest) < 0 ? version : oldest,
  );
}

function readJson(path: string): {
  engines?: { node?: string };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
} {
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("minNode24", () => {
  it.each([
    [">=14.0.0", [24, 0, 0]],
    [">=14.17", [24, 0, 0]],
    [">=8.3.0", [24, 0, 0]],
    [">=0.10.0", [24, 0, 0]],
    [">= 22", [24, 0, 0]],
    [">=18", [24, 0, 0]],
    ["^18.18.0 || ^20.9.0 || >=21.1.0", [24, 0, 0]],
    ["^22.22.2 || ^24.15.0 || >=26.0.0", [24, 15, 0]],
    ["^22.12.0 || ^24.0.0 || >=26.0.0", [24, 0, 0]],
    [">=24.15", [24, 15, 0]],
  ])("reads %s as needing Node %j", (range, expected) => {
    expect(minNode24(range)).toEqual(expected);
  });

  it("reports a range that excludes Node 24", () => {
    expect(minNode24(">=26")).toBeNull();
    expect(minNode24("^22.0.0")).toBeNull();
  });

  it("throws on a shape it does not know", () => {
    expect(() => minNode24("24.x")).toThrow(/Unknown engines\.node shape "24\.x"/);
  });
});

describe("web engines.node floor", () => {
  const pkg = readJson(join(WEB_ROOT, "package.json"));
  const floorRange = pkg.engines?.node ?? "";

  it("is an open floor on Node 24", () => {
    const match = /^>=(24(?:\.\d+){0,2})$/.exec(floorRange);
    expect(match, `engines.node "${floorRange}" must be >=24[.m[.p]]`).not.toBeNull();
  });

  it("covers the Node requirement of every direct dependency", () => {
    const floor = minNode24(floorRange) as Version;
    const names = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ];
    const problems: string[] = [];
    for (const name of names) {
      const range = readJson(join(WEB_ROOT, "node_modules", name, "package.json")).engines
        ?.node;
      if (!range) continue;
      const needed = minNode24(range);
      if (needed === null) {
        problems.push(`${name} (${range}) does not admit Node ${NODE_MAJOR}`);
      } else if (compare(needed, floor) > 0) {
        problems.push(
          `${name} needs Node ${format(needed)} but engines.node is "${floorRange}"`,
        );
      }
    }
    expect(problems).toEqual([]);
  });
});
