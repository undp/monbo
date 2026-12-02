import type { TFunction } from "i18next";
import { beforeAll, describe, expect, it } from "vitest";
import type { MapData } from "@/interfaces/LayerAnalysis";
import { createTestI18n } from "@/test/i18n";
import { makeCategory, makeMap } from "@/test/factories";
import { coveragePeriod, coveragePeriodText, groupLayersByCategory } from "./layerCatalog";

const deforestation = makeCategory();
const protectedAreas = makeCategory({ id: "protected_areas", icon: "shield" });
const frontier = makeCategory({ id: "frontier", polarity: "required" });

const gfw = makeMap({ id: 0, categoryId: "deforestation" });
const runap = makeMap({ id: 1, categoryId: "protected_areas" });
const ideam = makeMap({ id: 2, categoryId: "deforestation" });
const orphan = makeMap({ id: 3, categoryId: "wetlands" });

describe("groupLayersByCategory", () => {
  it("puts each layer under its category, in the API's order", () => {
    expect(
      groupLayersByCategory([deforestation, protectedAreas], [gfw, runap, ideam])
    ).toEqual([
      { category: deforestation, layers: [gfw, ideam] },
      { category: protectedAreas, layers: [runap] },
    ]);
  });

  it("keeps a category without layers", () => {
    expect(groupLayersByCategory([deforestation, frontier], [gfw])).toEqual([
      { category: deforestation, layers: [gfw] },
      { category: frontier, layers: [] },
    ]);
  });

  it("lists the layers of an unknown category last, without a category", () => {
    expect(groupLayersByCategory([deforestation], [orphan, gfw])).toEqual([
      { category: deforestation, layers: [gfw] },
      { category: null, layers: [orphan] },
    ]);
  });

  it("returns nothing for a country without categories or layers", () => {
    expect(groupLayersByCategory([], [])).toEqual([]);
  });
});

describe("coveragePeriod", () => {
  const dated = { periodStart: "2021-01-01", periodEnd: "2023-12-31" };
  let es: TFunction;
  let en: TFunction;

  beforeAll(async () => {
    es = (await createTestI18n("es")).t;
    en = (await createTestI18n("en")).t;
  });

  const texts = (overrides: Partial<MapData>, t: TFunction) => {
    const period = coveragePeriod(makeMap(overrides));
    return {
      cell: coveragePeriodText(period, t, "cell"),
      standalone: coveragePeriodText(period, t, "standalone"),
      labelled: coveragePeriodText(period, t, "labelled"),
      inline: coveragePeriodText(period, t, "inline"),
    };
  };

  it("is the years of the coverage dates", () => {
    expect(texts(dated, es)).toEqual({
      cell: "2021–2023",
      standalone: "2021–2023",
      labelled: "Período de cobertura: 2021–2023",
      inline: "2021–2023",
    });
    expect(texts(dated, en).labelled).toBe("Coverage period: 2021–2023");
  });

  it("reads in lower case inside a sentence", () => {
    expect(texts(dated, es).inline).toBe("2021–2023");
    expect(texts({ periodStart: "2021-01-01" }, es).inline).toBe("desde 2021");
    expect(texts({ periodEnd: "2023-12-31" }, es).inline).toBe("hasta 2023");
    expect(texts({ periodStart: "2021-01-01" }, en).inline).toBe("from 2021");
    expect(texts({ periodEnd: "2023-12-31" }, en).inline).toBe("until 2023");
  });

  it("is one year when both dates fall in it", () => {
    expect(
      texts({ periodStart: "2023-01-01", periodEnd: "2023-12-31" }, es).cell
    ).toBe("2023");
  });

  it("reads 'from' and 'until' when only one date is known", () => {
    expect(texts({ periodStart: "2021-01-01" }, es).cell).toBe("Desde 2021");
    expect(texts({ periodStart: "2021-01-01" }, en).cell).toBe("From 2021");
    expect(texts({ periodEnd: "2023-12-31" }, es).cell).toBe("Hasta 2023");
    expect(texts({ periodEnd: "2023-12-31" }, en).cell).toBe("Until 2023");
  });

  it("is unreported for a layer with years and no dates, never its analysis years", () => {
    const spanish = texts({ baseline: 2020, comparedAgainst: 2023 }, es);
    expect(spanish).toEqual({
      cell: "No informado por la fuente",
      standalone: "Período de cobertura: no informado por la fuente",
      labelled: "Período de cobertura: no informado por la fuente",
      inline: "período no informado por la fuente",
    });
    expect(Object.values(spanish).join(" ")).not.toContain("2020");
    expect(texts({ baseline: 2020, comparedAgainst: 2023 }, en).inline).toBe(
      "period not reported by the source"
    );
    expect(texts({ baseline: 2020, comparedAgainst: 2023 }, en).labelled).toBe(
      "Coverage period: not reported by the source"
    );
  });

  it("reads a malformed date as unknown", () => {
    expect(coveragePeriod(makeMap({ periodStart: "2021", periodEnd: "2023" }))).toEqual({
      kind: "unreported",
    });
  });

  it("keeps the content date of a layer without years, in every form", () => {
    expect(
      texts({ baseline: null, comparedAgainst: null, contentDate: "Actualizado en 2024" }, es)
    ).toEqual({
      cell: "Actualizado en 2024",
      standalone: "Actualizado en 2024",
      labelled: "Actualizado en 2024",
      inline: "Actualizado en 2024",
    });
  });

  it("is nothing for a layer without years, dates or content date", () => {
    expect(
      texts({ baseline: null, comparedAgainst: null, contentDate: null }, es)
    ).toEqual({ cell: null, standalone: null, labelled: null, inline: null });
  });
});
