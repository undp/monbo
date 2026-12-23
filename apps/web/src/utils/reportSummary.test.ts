import { describe, expect, it } from "vitest";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
} from "@/test/factories";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { categoryCell, reportSummary, sumDeclared } from "./reportSummary";

const deforestation = makeCategory();
const frontier = makeFrontierCategory();
const gfw = makeMap({ id: 1, alias: "GFW" });
const tmf = makeMap({ id: 2, alias: "TMF" });
const frontierMap = makeMap({ id: 3, alias: "Frontera", categoryId: "agricultural_frontier" });

const summary = (
  farms: FarmData[],
  values: Record<number, Record<string, number | null>>,
  maps = [gfw, tmf, frontierMap],
  categories = [deforestation, frontier],
  uploadFields: UploadField[] | null = null
) =>
  reportSummary(
    farms,
    Object.entries(values).map(([mapId, v]) => makeMapResults(Number(mapId), v)),
    maps,
    categories,
    uploadFields
  );

const DEFAULTS = defaultFields as UploadField[];
const without = (id: string) =>
  DEFAULTS.map((field) =>
    field.id === id ? ({ ...field, inReport: false } as UploadField) : field
  );

describe("the summary's buckets", () => {
  it("counts every farm in one bucket (an unknown-category layer keeps it from ok) and orders the report's categories", () => {
    const farms = ["flagged", "ok", "mixed", "orphan", "empty"].map((id) =>
      makeFarm({ id })
    );
    const orphanMap = makeMap({ id: 4, categoryId: "unlisted" });
    const result = reportSummary(
      farms,
      [
        makeMapResults(1, { flagged: 0.5, ok: 0, mixed: 0, orphan: 0, empty: null }),
        makeMapResults(3, { flagged: 1, ok: 1, mixed: null, orphan: 1, empty: null }),
        makeMapResults(4, { orphan: 0 }),
      ],
      [gfw, frontierMap, orphanMap],
      [deforestation, frontier]
    );
    expect(result.farmCount).toBe(5);
    expect(result.counts).toEqual({ flagged: 1, ok: 0, unknown: 4 });
    expect(result.counts.flagged + result.counts.ok + result.counts.unknown).toBe(
      result.farmCount
    );
    expect(result.categories).toEqual([
      { categoryId: "deforestation", layerIds: [1] },
      { categoryId: "agricultural_frontier", layerIds: [3] },
      { categoryId: null, layerIds: [4] },
    ]);
  });

  it("is flagged with one flagged and one unknown category", () => {
    const result = summary([makeFarm({ id: "A" })], {
      1: { A: 0.5 },
      3: { A: null },
    });
    expect(result.counts).toEqual({ flagged: 1, ok: 0, unknown: 0 });
  });

  it("is unknown with one ok and one unknown category, never ok", () => {
    const result = summary([makeFarm({ id: "A" })], {
      1: { A: 0 },
      3: { A: null },
    });
    expect(result.counts).toEqual({ flagged: 0, ok: 0, unknown: 1 });
  });

  it("is ok when every category is ok", () => {
    const result = summary([makeFarm({ id: "A" })], { 1: { A: 0 }, 3: { A: 1 } });
    expect(result.counts).toEqual({ flagged: 0, ok: 1, unknown: 0 });
  });

  it("is unknown when every result is null", () => {
    const result = summary([makeFarm({ id: "A" })], { 1: { A: null }, 3: { A: null } });
    expect(result.counts).toEqual({ flagged: 0, ok: 0, unknown: 1 });
    expect(result.rows[0].cells).toEqual([
      { resultClass: "unknown", notAssessable: false },
      { resultClass: "unknown", notAssessable: false },
    ]);
  });

  it("throws for a result whose map is missing", () => {
    expect(() =>
      reportSummary([makeFarm()], [makeMapResults(9, { F01: 0 })], [gfw], [deforestation])
    ).toThrow("Map data not found for map 9");
  });
});

describe("categoryCell", () => {
  const smallFarm = makeFarm({
    id: "S",
    polygon: { type: "point", areaEstimated: false, area: 40, details: { center: { lat: 1, lng: 1 }, radius: 3.5 } },
  });

  it("is not assessable when every layer without a result is smaller than a pixel", () => {
    const result = summary([smallFarm], { 1: { S: 0 }, 2: { S: 0 } }, [gfw, tmf], [deforestation]);
    expect(result.rows[0].cells[0]).toEqual({ resultClass: "unknown", notAssessable: true });
  });

  it("is not not-assessable when another layer has no data", () => {
    const third = makeMap({ id: 5, alias: "IDEAM" });
    const result = summary(
      [smallFarm],
      { 1: { S: 0 }, 2: { S: 0 }, 5: { S: null } },
      [gfw, tmf, third],
      [deforestation]
    );
    expect(result.rows[0].cells[0]).toEqual({ resultClass: "unknown", notAssessable: false });
  });

  it("never reads a null value as not assessable", () => {
    expect(categoryCell([{ resultClass: "unknown", notAssessableAt: null }])).toEqual({
      resultClass: "unknown",
      notAssessable: false,
    });
  });
});

describe("the summary's production", () => {
  const withProduction = (id: string, production: number, unit: string) =>
    makeFarm({ id, production, productionQuantityUnit: unit });

  it("adds per unit, ignoring case and spaces, and counts the undeclared", () => {
    const farms = [
      withProduction("A", 12000, "kg"),
      withProduction("B", 400, "KG"),
      withProduction("C", 3, " t "),
      withProduction("D", 0, "kg"),
    ];
    const result = summary(farms, { 1: { A: 0, B: 0, C: 0, D: 0 } }, [gfw], [deforestation]);
    expect(result.production).toEqual({
      inReport: true,
      totals: [
        { unit: "kg", amount: 12400 },
        { unit: "t", amount: 3 },
      ],
      undeclared: 1,
    });
    expect(result.rows[3].production).toBeNull();
  });

  it("leaves NaN and negative production out", () => {
    const farms = [withProduction("A", NaN, "kg"), withProduction("B", -5, "kg")];
    const result = summary(farms, { 1: { A: 0, B: 0 } }, [gfw], [deforestation]);
    expect(result.production).toEqual({
      inReport: true,
      totals: [],
      undeclared: 2,
    });
  });

  it("keeps an empty unit as its own total", () => {
    const farms = [withProduction("A", 5, ""), withProduction("B", 2, "kg")];
    const result = summary(farms, { 1: { A: 0, B: 0 } }, [gfw], [deforestation]);
    expect(result.production.totals).toEqual([
      { unit: "", amount: 5 },
      { unit: "kg", amount: 2 },
    ]);
  });

  it("sums exactly to the declared decimals", () => {
    expect(sumDeclared([0.1, 0.2])).toBe(0.3);
  });

  it("builds the producer text from the id and the name", () => {
    const farms = [
      makeFarm({ id: "A", producerId: "P1", producer: "Ana" }),
      makeFarm({ id: "B", producerId: "", producer: "Beto" }),
      makeFarm({ id: "C", producerId: "", producer: "" }),
    ];
    const result = summary(farms, { 1: { A: 0, B: 0, C: 0 } }, [gfw], [deforestation]);
    expect(result.rows.map((r) => r.producer)).toEqual(["P1 / Ana", "Beto", null]);
  });
});

describe("the summary's coverage", () => {
  const ending = (end: string) => makeFarm({ productionPeriod: { start: "2023-01-01", end } });
  const covered = [gfw, tmf].map((m) => ({ ...m, periodEnd: "2023-12-31" }));

  it("says once the layers whose coverage ends before the production of some farms", () => {
    const farms = [
      { ...ending("2025-06-15"), id: "A" },
      { ...ending("2025-01-15"), id: "B" },
      { ...ending("2023-06-30"), id: "C" },
    ];
    const result = summary(farms, { 1: { A: 0, B: 0, C: 0 }, 2: { A: 0, B: 0, C: 0 } }, covered, [deforestation]);
    expect(result.coverage).toEqual([
      {
        categoryId: "deforestation",
        incomplete: [{ coverageEnd: "2023-12-31", layerIds: [1, 2], farms: 2 }],
        unknownLayerIds: [],
      },
    ]);
  });

  it("lists the layers whose coverage the source doesn't report", () => {
    const ideam = makeMap({ id: 5, alias: "IDEAM", periodEnd: null });
    const result = summary(
      [{ ...ending("2023-06-30"), id: "A" }],
      { 1: { A: 0 }, 5: { A: 0 } },
      [covered[0], ideam],
      [deforestation]
    );
    expect(result.coverage).toEqual([
      { categoryId: "deforestation", incomplete: [], unknownLayerIds: [5] },
    ]);
  });

  it("adds nothing for a non-temporal category or a covered one", () => {
    const farms = [{ ...ending("2023-06-30"), id: "A" }];
    const result = summary(
      farms,
      { 1: { A: 0 }, 3: { A: 0 } },
      [covered[0], { ...frontierMap, periodEnd: null }],
      [deforestation, frontier]
    );
    expect(result.coverage).toEqual([]);
  });
});

describe("the summary with the country's upload fields", () => {
  const ending = (id: string, end: string | null) =>
    makeFarm({
      id,
      productionPeriod: end ? { start: "2023-01-01", end } : null,
    });
  const covered = [gfw, tmf].map((m) => ({ ...m, periodEnd: "2023-12-31" }));
  const values = { 1: { A: 0, B: 0, C: 0 }, 2: { A: 0, B: 0, C: 0 } };
  const run = (farms: FarmData[], fields: UploadField[] | null = null) =>
    summary(farms, values, covered, [deforestation], fields);

  it("keeps the production out when the field is out of the report", () => {
    const farms = [ending("A", "2025-06-15")];
    expect(run(farms).production.inReport).toBe(true);
    expect(run(farms, DEFAULTS).production.inReport).toBe(true);
    expect(run(farms, without("production")).production.inReport).toBe(false);
  });

  it("counts a null production as undeclared, never as an amount", () => {
    const result = run([makeFarm({ id: "A", production: null })]);
    expect(result.rows[0].production).toBeNull();
    expect(result.production.undeclared).toBe(1);
    expect(result.production.totals).toEqual([]);
  });

  it("has no coverage entry when no polygon has a production date", () => {
    const farms = [ending("A", null), ending("B", null), ending("C", null)];
    expect(run(farms).coverage).toEqual([]);
  });

  it("counts only the polygons with a production date", () => {
    const farms = [ending("A", "2025-06-15"), ending("B", "2025-01-15"), ending("C", null)];
    const [entry] = run(farms).coverage;
    expect(entry.incomplete).toEqual([
      { coverageEnd: "2023-12-31", layerIds: [1, 2], farms: 2 },
    ]);
  });

  it("has no coverage entry when the production date is out of the report", () => {
    const farms = [ending("A", "2025-06-15")];
    expect(run(farms, without("productionDate")).coverage).toEqual([]);
  });

  it("compares the real end when the end date is out of the report", () => {
    const farms = [ending("A", "2025-06-15")];
    const [entry] = run(farms, without("productionDateEnd")).coverage;
    expect(entry.incomplete).toEqual([
      { coverageEnd: "2023-12-31", layerIds: [1, 2], farms: 1 },
    ]);
  });

  it("lists an undated layer as unknown only when some polygon has a period", () => {
    const ideam = makeMap({ id: 5, alias: "IDEAM", periodEnd: null });
    const go = (farms: FarmData[]) =>
      summary(farms, { 5: { A: 0 } }, [ideam], [deforestation]).coverage;
    expect(go([ending("A", null)])).toEqual([]);
    expect(go([ending("A", "2025-06-15")])).toEqual([
      { categoryId: "deforestation", incomplete: [], unknownLayerIds: [5] },
    ]);
  });
});
