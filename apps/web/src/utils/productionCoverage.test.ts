import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeCategory } from "@/test/factories";
import { inTimeZone } from "@/test/timeZone";
import {
  productionCoverage,
  productionCoverageText,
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

describe("productionCoverageText", () => {
  inTimeZone("America/Bogota");

  const tFor = async (locale: TestLocale) =>
    (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  const text = async (
    locale: TestLocale,
    coverage: NonNullable<ReturnType<typeof productionCoverage>>
  ) => productionCoverageText(coverage, await tFor(locale), locale);

  const eighteen = productionCoverage("2023-12-31", "2025-06-15", category)!;
  const one = productionCoverage("2023-12-31", "2024-01-01", category)!;
  const unknown = productionCoverage(null, "2025-06-15", category)!;

  it("prints the days and the gap in Spanish", async () => {
    const es = await text("es", eighteen);
    for (const part of ["Cobertura incompleta", "31 dic 2023", "15 jun 2025", "18 meses"]) {
      expect(es).toContain(part);
    }
    expect(await text("es", one)).toContain("1 mes antes");
    expect(await text("es", unknown)).toContain("no informada por la fuente");
  });

  it("prints the days and the gap in English", async () => {
    const en = await text("en", eighteen);
    for (const part of ["Incomplete coverage", "31 Dec 2023", "15 Jun 2025", "18 months"]) {
      expect(en).toContain(part);
    }
    expect(await text("en", one)).toContain("1 month before");
    expect(await text("en", unknown)).toContain("not reported by the source");
  });
});
