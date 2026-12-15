import { beforeEach, describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n } from "@/test/i18n";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeRuntimeConfig,
} from "@/test/factories";
import { categoryRule, groupFarmsByResult } from "./layerResults";
import { useNoObservationsCountByMap } from "@/hooks/useNoObservationsCountByMap";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { layerResult } from "./layerCategories";
import { layerResultText } from "./resultLabels";

const tFor = async (locale: "es" | "en") =>
  (await createTestI18n(locale)).getFixedT(locale) as TFunction;

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
});

describe("layerResultText", () => {
  const deforestation = makeCategory({ thresholdPercentage: 2 });
  const frontier = makeFrontierCategory();

  it("names each class of an avoid category, in Spanish", async () => {
    const t = await tFor("es");
    expect(layerResultText(0, deforestation, t, "es", null, false)).toBe("Libre de deforestación");
    // Below the threshold is ok, without a percentage (D16).
    expect(layerResultText(0.005, deforestation, t, "es", null, false)).toBe(
      "Libre de deforestación"
    );
    expect(layerResultText(0.05, deforestation, t, "es", null, false)).toBe(
      "5% del área · Con deforestación"
    );
    expect(layerResultText(null, deforestation, t, "es", null, false)).toBe("Sin dato");
    expect(layerResultText(undefined, deforestation, t, "es", null, false)).toBe("Sin dato");
  });

  it("shows how much of the farm is inside a required category's layer", async () => {
    const t = await tFor("es");
    expect(layerResultText(0.82, frontier, t, "es", null, false)).toBe(
      "82% dentro · Fuera de la frontera agrícola"
    );
    expect(layerResultText(0.96, frontier, t, "es", null, false)).toBe(
      "Dentro de la frontera agrícola"
    );
  });

  it("never shows a flagged share inside as the least the category asks for", async () => {
    const t = await tFor("es");
    // 94.96% inside the frontier, which asks for 95: it would round to 95%.
    expect(layerResultText(0.9496, frontier, t, "es", null, false)).toBe(
      "< 95% dentro · Fuera de la frontera agrícola"
    );
    expect(layerResultText(0.94, frontier, t, "es", null, false)).toBe(
      "94% dentro · Fuera de la frontera agrícola"
    );
  });

  it("uses the category's English texts", async () => {
    const t = await tFor("en");
    expect(layerResultText(0.82, frontier, t, "en", null, false)).toBe(
      "82% inside · Outside the agricultural frontier"
    );
    expect(layerResultText(null, frontier, t, "en", null, false)).toBe("No data");
  });

  it("never shows a flagged finding as 0% with a threshold of 0", async () => {
    const t = await tFor("es");
    const strict = makeCategory({ thresholdPercentage: 0 });
    const strictFrontier = makeFrontierCategory({ thresholdPercentage: 0 });
    // 0.04% of the farm: flagged, too small for one decimal.
    expect(layerResultText(0.0004, strict, t, "es", null, false)).toBe("< 0,1% del área · Con deforestación");
    expect(layerResultText(0.00049, strict, t, "es", null, false)).toBe(
      "< 0,1% del área · Con deforestación"
    );
    // Its required mirror: all but 0.04% of the farm inside the frontier.
    expect(layerResultText(0.9996, strictFrontier, t, "es", null, false)).toBe(
      "> 99,9% dentro · Fuera de la frontera agrícola"
    );
    // At the display resolution and above, the percentage itself.
    expect(layerResultText(0.001, strict, t, "es", null, false)).toBe("0,1% del área · Con deforestación");
    expect(layerResultText(0.0123, strict, t, "es", null, false)).toBe("1,2% del área · Con deforestación");
    // Nothing at all is ok, not "< 0,1%".
    expect(layerResultText(0, strict, t, "es", null, false)).toBe("Libre de deforestación");
    expect(layerResultText(1, strictFrontier, t, "es", null, false)).toBe(
      "Dentro de la frontera agrícola"
    );
    const en = await tFor("en");
    expect(layerResultText(0.0004, strict, en, "en", null, false)).toBe(
      "< 0.1% of the area · With deforestation"
    );
  });

  it("prints only the label of a farm smaller than the layer's pixel", async () => {
    const t = await tFor("es");
    const scale = { farmArea: 40, pixelSize: 30 };
    expect(layerResultText(0, deforestation, t, "es", scale, false)).toBe(
      "No evaluable a 30 m"
    );
    expect(layerResultText(1, deforestation, t, "es", scale, false)).toBe(
      "No evaluable a 30 m"
    );
  });

  it("a flagged point shows only its label", async () => {
    const t = await tFor("es");
    const strict = makeCategory({ thresholdPercentage: 0 });
    const strictFrontier = makeFrontierCategory({ thresholdPercentage: 0 });
    expect(layerResultText(0.0004, strict, t, "es", null, true)).toBe(
      "Con deforestación"
    );
    expect(layerResultText(0.9996, strictFrontier, t, "es", null, true)).toBe(
      "Fuera de la frontera agrícola"
    );
  });

  it("a flagged polygon says the share of its area", async () => {
    const strict = makeCategory({ thresholdPercentage: 0 });
    expect(layerResultText(0.0123, strict, await tFor("es"), "es", null, false)).toBe(
      "1,2% del área · Con deforestación"
    );
    expect(layerResultText(0.0123, strict, await tFor("en"), "en", null, false)).toBe(
      "1.2% of the area · With deforestation"
    );
  });

  it("reads the other classes the same for a point and a polygon", async () => {
    const t = await tFor("es");
    const scale = { farmArea: 40, pixelSize: 30 };
    for (const isPoint of [true, false]) {
      expect(layerResultText(0, deforestation, t, "es", null, isPoint)).toBe(
        "Libre de deforestación"
      );
      expect(layerResultText(null, deforestation, t, "es", null, isPoint)).toBe(
        "Sin dato"
      );
      expect(layerResultText(0.5, deforestation, t, "es", scale, isPoint)).toBe(
        "No evaluable a 30 m"
      );
    }
  });

  it("reads every result as no data when the category is missing", async () => {
    const t = await tFor("es");
    expect(layerResultText(0, null, t, "es", null, false)).toBe("Sin dato");
    expect(layerResultText(0.9, null, t, "es", null, false)).toBe("Sin dato");
  });
});

// The helpers agree with each other here; that the views use them is tested in
// MapView.test.tsx and LayerResultsTable.test.tsx.
describe("one classification across helpers", () => {
  it("gives the same free count in the grouping, the table and the PDF", async () => {
    const t = await tFor("es");
    const category = makeCategory({ thresholdPercentage: 2 });
    const values = { F01: 0, F02: 0.005, F03: 0.02, F04: 0.05, F05: null };
    const farms = Object.keys(values).map((id) => makeFarm({ id }));
    const results = makeMapResults(1, values);

    const mapGroups = groupFarmsByResult(
      farms,
      results,
      categoryRule(category),
      makeMap({ id: 1 })
    );
    const tableCells = results.farmResults.map(({ value }) =>
      layerResultText(value, category, t, "es", null, false)
    );
    // The PDF and the exports read the same category
    const pdfTexts = results.farmResults.map(
      ({ value }) => layerResult(value, category, t, "es", null).label
    );

    const { result } = await renderHookWithData(() => useNoObservationsCountByMap(), {
      context: makeDataContext({
        farmsData: farms,
        territorialAnalysisParams: {
          polygonsSubset: "all",
          excludedFarms: [],
          countryAlerts: [],
          selectedMaps: [makeMap({ id: 1 })],
        },
        territorialAnalysisResults: [results],
        availableCategories: [category],
      }),
    });

    expect(mapGroups.ok).toHaveLength(3);
    // The counter reads the same grouping
    expect(result.current[0].count).toBe(mapGroups.ok.length);
    expect(
      tableCells.filter((text) => text === "Libre de deforestación")
    ).toHaveLength(3);
    expect(
      pdfTexts.filter((text) => text === "Libre de deforestación")
    ).toHaveLength(3);
    // The null farm is "no data" everywhere, never free.
    expect(mapGroups.unknown.map(({ id }) => id)).toEqual(["F05"]);
    expect(tableCells[4]).toBe("Sin dato");
  });
});
