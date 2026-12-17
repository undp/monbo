import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import readerHeaderNames from "@/test/fixtures/readerHeaderNames.json";
import { getHeaderKey, headerKeywordsMappings } from "./templateHeaders";

const SRC = resolve(__dirname, "..");
const IMPORT_RE =
  /^\s*(?:import|export)\s+(type\s+)?(?:[^;]*?\s+from\s+)?["']([^"']+)["']/gm;

const resolveModule = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/")
    ? resolve(SRC, spec.slice(2))
    : spec.startsWith(".")
      ? resolve(dirname(from), spec)
      : null;
  if (!base) return null;
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    try {
      readFileSync(base + ext);
      return base + ext;
    } catch {
      // try the next extension
    }
  }
  return null;
};

const heavyImports = (entry: string): string[] => {
  const seen = new Set<string>();
  const found: string[] = [];
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    for (const [, typeOnly, spec] of source.matchAll(IMPORT_RE)) {
      if (typeOnly) continue;
      if (spec === "xlsx" || spec === "exceljs") found.push(`${file}: ${spec}`);
      const next = resolveModule(file, spec);
      if (next) visit(next);
    }
  };
  visit(entry);
  return found;
};

describe("templateHeaders", () => {
  it("never reaches xlsx or exceljs through its imports", () => {
    expect(heavyImports(resolve(__dirname, "templateHeaders.ts"))).toEqual([]);
  });

  // The PDF report's worker reads the farms' fields through it: the Excel libraries
  // (~1 MB) must stay out of that bundle.
  it("keeps the report's field rows free of xlsx and exceljs", () => {
    expect(heavyImports(resolve(__dirname, "report/farmFields.ts"))).toEqual([]);
  });

  it("detects a heavy import in a module graph", () => {
    expect(heavyImports(resolve(__dirname, "excel.ts")).length).toBeGreaterThan(0);
  });

  it("maps a Spanish header to its key", () => {
    expect(getHeaderKey("Nombre productor")).toBe("producerName");
  });

  it("maps the coordinates header of the current template", () => {
    expect(getHeaderKey("Coordenadas parcela")).toBe("farmCoordinates");
    expect(getHeaderKey("COORDENADAS  PARCELA ")).toBe("farmCoordinates");
  });

  it("still maps the legacy coordinates header", () => {
    expect(getHeaderKey("Coordenadas finca")).toBe("farmCoordinates");
  });

  it("maps a two-line bilingual header", () => {
    expect(getHeaderKey("Nombre productor\nProducer name")).toBe("producerName");
    expect(getHeaderKey("Unknown\nProduction date")).toBe("productionDate");
  });

  it("returns undefined for an unknown header", () => {
    expect(getHeaderKey("nothing")).toBeUndefined();
  });

  // The field admin (API) refuses labels equal to these names.
  it("matches the fixed headers the API refuses as labels", () => {
    expect(headerKeywordsMappings).toEqual(readerHeaderNames);
  });
});
