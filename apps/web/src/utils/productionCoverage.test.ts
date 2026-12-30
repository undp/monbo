import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeCategory, makeMap } from "@/test/factories";
import { inTimeZone } from "@/test/timeZone";
import type { MapData } from "@/interfaces/LayerAnalysis";
import {
  categoryCoverage,
  categoryCoverageLines,
  productionCoverage,
} from "./productionCoverage";

const category = makeCategory();

describe("productionCoverage", () => {
  it("counts the calendar months from the coverage end to the production end", () => {
    expect(productionCoverage("2023-12-31", "2025-06-15", category)).toEqual({
      kind: "incomplete",
      months: 18,
      coverageEnd: "2023-12-31",
      productionEnd: "2025-06-15",
    });
  });

  it("is null when production ends on or before the coverage end", () => {
    expect(productionCoverage("2023-12-31", "2023-12-31", category)).toBeNull();
    expect(productionCoverage("2023-12-31", "2023-06-30", category)).toBeNull();
  });

  it("counts at least one month for any day after the coverage", () => {
    const months = (end: string, production: string) =>
      productionCoverage(end, production, category);
    expect(months("2023-12-31", "2024-01-01")).toMatchObject({ months: 1 });
    expect(months("2023-12-15", "2023-12-20")).toMatchObject({ months: 1 });
  });

  it("is unknown without a valid coverage end", () => {
    expect(productionCoverage(null, "2025-06-15", category)).toEqual({
      kind: "unknown",
    });
    expect(productionCoverage("2023", "2025-06-15", category)).toEqual({
      kind: "unknown",
    });
  });

  it("does not apply to a non-temporal or an unknown category", () => {
    const flat = makeCategory({ temporal: false });
    expect(productionCoverage("2023-12-31", "2025-06-15", flat)).toBeNull();
    expect(productionCoverage(null, "2025-06-15", flat)).toBeNull();
    expect(productionCoverage("2023-12-31", "2025-06-15", null)).toBeNull();
  });
});

describe("a null production end", () => {
  it("gives no coverage, even for a layer without periodEnd", () => {
    expect(productionCoverage(null, null, category)).toBeNull();
    expect(productionCoverage("2023-12-31", null, category)).toBeNull();
    const undated = makeMap({ id: 9, periodEnd: null });
    expect(categoryCoverage([undated, makeMap({ id: 8 })], null, category)).toBeNull();
  });
});

describe("categoryCoverage", () => {
  const layer = (id: number, alias: string, periodEnd: string | null) =>
    makeMap({ id, alias, periodStart: "2021-01-01", periodEnd });
  const gfw = layer(1, "GFW", "2023-12-31");
  const tmf = layer(2, "TMF", "2023-12-31");
  const later = layer(3, "IDEAM", "2024-12-31");
  const undated = layer(4, "RAISG", null);

  it("groups the layers that share a coverage end", () => {
    const coverage = categoryCoverage([gfw, tmf], "2025-06-15", category)!;
    expect(coverage.incomplete).toEqual([
      {
        coverageEnd: "2023-12-31",
        productionEnd: "2025-06-15",
        months: 18,
        layers: [gfw, tmf],
      },
    ]);
    expect(coverage.unknown).toEqual([]);
    expect(coverage.layerCount).toBe(2);
  });

  it("keeps one group per coverage end, in the layers' order", () => {
    const coverage = categoryCoverage([gfw, later, tmf], "2025-06-15", category)!;
    expect(coverage.incomplete.map((g) => [g.months, g.layers])).toEqual([
      [18, [gfw, tmf]],
      [6, [later]],
    ]);
  });

  it("lists the temporal layers without a period end as unknown", () => {
    const coverage = categoryCoverage([gfw, undated], "2025-06-15", category)!;
    expect(coverage.unknown).toEqual([undated]);
    expect(coverage.incomplete).toHaveLength(1);
  });

  it("is null when the production ends within the coverage", () => {
    expect(categoryCoverage([gfw, tmf], "2023-12-31", category)).toBeNull();
  });

  it("is null for a non-temporal or an unknown category", () => {
    const flat = makeCategory({ temporal: false });
    expect(categoryCoverage([gfw, undated], "2025-06-15", flat)).toBeNull();
    expect(categoryCoverage([gfw, undated], "2025-06-15", null)).toBeNull();
  });
});

describe("categoryCoverageLines", () => {
  inTimeZone("America/Bogota");

  const layer = (id: number, alias: string, periodEnd: string | null) =>
    makeMap({ id, alias, periodStart: "2021-01-01", periodEnd });
  const gfw = layer(1, "GFW", "2023-12-31");
  const tmf = layer(2, "TMF", "2023-12-31");
  const ideam = layer(3, "IDEAM", null);
  const lines = async (
    locale: TestLocale,
    layers: MapData[],
    productionEnd = "2025-06-15"
  ) => {
    const t = (await createTestI18n(locale)).getFixedT(locale) as TFunction;
    return categoryCoverageLines(
      categoryCoverage(layers, productionEnd, category)!,
      t,
      locale
    );
  };

  it("says all the layers when every layer of the category is incomplete", async () => {
    const [es] = await lines("es", [gfw, tmf]);
    expect(es).toBe(
      "Cobertura incompleta en las 2 capas: hasta el 31 dic 2023, 18 meses antes del fin de la producción (15 jun 2025)."
    );
    const [en] = await lines("en", [gfw, tmf]);
    expect(en).toBe(
      "Incomplete coverage in all 2 layers: up to 31 Dec 2023, 18 months before production ended (15 Jun 2025)."
    );
  });

  it("names the layers when only some of the category is incomplete", async () => {
    const covered = layer(5, "UPRA", "2030-12-31");
    expect((await lines("es", [gfw, tmf, covered]))[0]).toContain(
      "en GFW 2021–2023 y TMF 2021–2023:"
    );
    expect((await lines("en", [gfw, tmf, covered]))[0]).toContain(
      "in GFW 2021–2023 and TMF 2021–2023:"
    );
  });

  it("names a single incomplete layer, even when it is the only one", async () => {
    expect((await lines("es", [gfw]))[0]).toContain("en GFW 2021–2023:");
  });

  it("puts the not-reported line after the incomplete ones", async () => {
    const result = await lines("es", [ideam, gfw, tmf]);
    expect(result).toHaveLength(2);
    expect(result[0]).toContain("Cobertura incompleta en GFW 2021–2023 y TMF");
    expect(result[1]).toBe(
      "Cobertura no informada por la fuente en IDEAM: no se puede comparar con la fecha de producción."
    );
    expect((await lines("en", [ideam]))[0]).toBe(
      "Coverage not reported by the source in IDEAM: it can't be compared with the production date."
    );
  });

  it("uses the singular for one month", async () => {
    expect((await lines("es", [gfw], "2024-01-01"))[0]).toContain("1 mes antes");
    expect((await lines("en", [gfw], "2024-01-01"))[0]).toContain("1 month before");
  });
});
