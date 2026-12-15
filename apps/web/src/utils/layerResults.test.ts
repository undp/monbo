import { describe, expect, it } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeRuntimeConfig,
} from "@/test/factories";
import {
  categoryRule,
  classifyFarmInCategory,
  classifyResult,
  findingRatio,
  groupFarmsByResult,
  groupLayersByCategory,
  layerCategory,
  layerRule,
  notAssessableAt,
  resultScale,
  type ClassificationRule,
  type ResultScale,
} from "./layerResults";

const avoid = (thresholdPercentage: number): ClassificationRule => ({
  polarity: "avoid",
  thresholdPercentage,
});
const required = (thresholdPercentage: number): ClassificationRule => ({
  polarity: "required",
  thresholdPercentage,
});

describe("findingRatio", () => {
  it("is the coverage for avoid and its complement for required", () => {
    expect(findingRatio(0.25, "avoid")).toBe(0.25);
    expect(findingRatio(0.25, "required")).toBe(0.75);
  });
});

describe("a required farm covered but for rounding", () => {
  it("has no finding and is ok even with a threshold of 0", () => {
    expect(findingRatio(1 - 5e-12, "required")).toBe(0);
    expect(classifyResult(1 - 5e-12, required(0), null)).toBe("ok");
  });

  it("flags a farm that is really outside, however little", () => {
    expect(classifyResult(1 - 1e-9, required(0), null)).toBe("flagged");
  });

  it("never rounds an avoid result: a tiny loss stays a finding", () => {
    expect(findingRatio(5e-12, "avoid")).toBe(5e-12);
    expect(classifyResult(5e-12, avoid(0), null)).toBe("flagged");
  });
});

describe("classifyResult", () => {
  it("flags an avoid result above the threshold and not one below it", () => {
    expect(classifyResult(0.05, avoid(2), null)).toBe("flagged");
    expect(classifyResult(0.005, avoid(2), null)).toBe("ok");
  });

  it("flags a required result by what lies outside the layer", () => {
    expect(classifyResult(0.9, required(5), null)).toBe("flagged");
    expect(classifyResult(1, required(5), null)).toBe("ok");
    expect(classifyResult(0, required(5), null)).toBe("flagged");
    // The same value, opposite answers: a swapped polarity can't go unnoticed.
    expect(classifyResult(0.97, avoid(5), null)).toBe("flagged");
    expect(classifyResult(0.97, required(5), null)).toBe("ok");
  });

  it("does not flag a value exactly on the threshold, for either polarity", () => {
    expect(classifyResult(0.01, avoid(1), null)).toBe("ok");
    expect(classifyResult(0.0101, avoid(1), null)).toBe("flagged");
    // Raw floating point puts these a hair above the threshold:
    // 100 × 0.07 = 7.000000000000001, 100 × (1 − 0.58) = 42.00000000000001.
    expect(classifyResult(0.07, avoid(7), null)).toBe("ok");
    expect(classifyResult(0.58, required(42), null)).toBe("ok");
    expect(classifyResult(0.99, required(1), null)).toBe("ok");
    expect(classifyResult(0.9899, required(1), null)).toBe("flagged");
  });

  it("is exact on every threshold in quarter points from 0 to 100", () => {
    for (let quarters = 0; quarters <= 400; quarters++) {
      const threshold = quarters / 4;
      // The value a user would read as "exactly the threshold", as a decimal.
      const onAvoid = Number((threshold / 100).toFixed(4));
      const onRequired = Number((1 - threshold / 100).toFixed(4));
      expect(classifyResult(onAvoid, avoid(threshold), null)).toBe("ok");
      expect(classifyResult(onRequired, required(threshold), null)).toBe("ok");
      // One ten-thousandth of a point past it is flagged.
      if (threshold < 100) {
        expect(classifyResult(onAvoid + 1e-6, avoid(threshold), null)).toBe("flagged");
        expect(classifyResult(onRequired - 1e-6, required(threshold), null)).toBe(
          "flagged"
        );
      }
    }
  });

  it("flags any finding above 0 with a threshold of 0", () => {
    expect(classifyResult(0, avoid(0), null)).toBe("ok");
    expect(classifyResult(0.000001, avoid(0), null)).toBe("flagged");
    expect(classifyResult(1e-12, avoid(0), null)).toBe("flagged");
  });

  it("keeps tiny thresholds apart from the findings next to them", () => {
    // A threshold of 0.0000001% (the API accepts any percentage).
    expect(classifyResult(1e-9, avoid(1e-7), null)).toBe("ok");
    expect(classifyResult(1.5e-9, avoid(1e-7), null)).toBe("flagged");
    expect(classifyResult(1 - 1.5e-9, required(1e-7), null)).toBe("flagged");
  });

  it("never treats a missing result as a value", () => {
    for (const rule of [avoid(0), avoid(100), required(0), required(100)]) {
      expect(classifyResult(null, rule, null)).toBe("unknown");
      expect(classifyResult(undefined, rule, null)).toBe("unknown");
    }
  });
});

describe("a farm smaller than one pixel", () => {
  const scale = (farmArea: number | null, pixelSize = 30): ResultScale => ({
    farmArea,
    pixelSize,
  });

  it("is not assessable, whatever its value", () => {
    expect(classifyResult(0, avoid(0), scale(40))).toBe("unknown");
    expect(classifyResult(1, avoid(0), scale(40))).toBe("unknown");
    expect(notAssessableAt(scale(40))).toBe(30);
  });

  it("depends on the pixel size of the layer", () => {
    expect(classifyResult(0, avoid(0), scale(400))).toBe("unknown");
    expect(classifyResult(0, avoid(0), scale(400, 10))).toBe("ok");
  });

  it("is assessable from exactly one pixel", () => {
    expect(classifyResult(0, avoid(0), scale(900))).toBe("ok");
    expect(notAssessableAt(scale(900))).toBeNull();
  });

  it("is classified from its value when its area is unknown", () => {
    for (const area of [null, -1, 0]) {
      expect(classifyResult(0, avoid(0), scale(area))).toBe("ok");
      expect(classifyResult(0.5, avoid(0), scale(area))).toBe("flagged");
      expect(notAssessableAt(scale(area))).toBeNull();
    }
    expect(classifyResult(0, avoid(0), null)).toBe("ok");
  });

  it("is taken from the farm and the layer", () => {
    const farm = makeFarm({
      polygon: { ...makeFarm().polygon, area: 40 },
    });
    expect(resultScale(farm, makeMap({ pixelSize: 30 }))).toEqual({
      farmArea: 40,
      pixelSize: 30,
    });
  });
});

describe("groupFarmsByResult", () => {
  const farms = ["F01", "F02", "F03", "F04"].map((id) => makeFarm({ id }));

  it("puts a farm with a null result in its own group, not with the clean ones", () => {
    const groups = groupFarmsByResult(
      farms,
      makeMapResults(1, { F01: 0, F02: null, F03: 0.3 }),
      avoid(2),
      makeMap()
    );
    expect(groups.ok.map(({ id }) => id)).toEqual(["F01"]);
    expect(groups.flagged.map(({ id }) => id)).toEqual(["F03"]);
    // F02 (null) and F04 (no result for this layer) are unknown.
    expect(groups.unknown.map(({ id }) => id)).toEqual(["F02", "F04"]);
  });

  it("puts a farm smaller than the layer's pixel in unknown", () => {
    const small = makeFarm({
      id: "S",
      polygon: { ...makeFarm().polygon, area: 40 },
    });
    const groups = groupFarmsByResult(
      [small, ...farms],
      makeMapResults(1, { S: 0, F01: 0 }),
      avoid(0),
      makeMap({ pixelSize: 30 })
    );
    expect(groups.unknown.map(({ id }) => id)).toContain("S");
    expect(groups.ok.map(({ id }) => id)).toEqual(["F01"]);
  });

  it("puts every farm in unknown when the layer has no results", () => {
    const groups = groupFarmsByResult(farms, undefined, avoid(2), null);
    expect(groups.unknown).toHaveLength(4);
    expect(groups.ok).toHaveLength(0);
  });
});

describe("categoryRule and layerRule", () => {
  const frontier = makeFrontierCategory();
  const deforestation = makeCategory({ thresholdPercentage: 10 });
  const categories = [deforestation, frontier];

  it("takes the polarity and threshold of the category", () => {
    expect(categoryRule(frontier)).toEqual({
      polarity: "required",
      thresholdPercentage: 5,
    });
  });

  it("reads a frontier layer with the required rule", () => {
    const rule = layerRule(makeMap({ categoryId: frontier.id }), categories);
    expect(classifyResult(0.9, rule, null)).toBe("flagged");
    expect(classifyResult(0.96, rule, null)).toBe("ok");
  });

  it("uses the category's threshold, not the global one", () => {
    setRuntimeConfig(makeRuntimeConfig({
      overlapThresholdPercentage: 5,
      deforestationThresholdPercentage: 2,
    }));
    const rule = layerRule(makeMap({ categoryId: "deforestation" }), categories);
    expect(classifyResult(0.05, rule, null)).toBe("ok");
  });

  it("gives no rule for a category that is not listed, and unknown results", () => {
    const layer = makeMap({ categoryId: "protected-areas" });
    expect(layerCategory(layer, categories)).toBeNull();
    expect(layerRule(layer, categories)).toBeNull();
    expect(classifyResult(0, null, null)).toBe("unknown");
    expect(classifyResult(0.9, null, null)).toBe("unknown");
  });
});

describe("classifyFarmInCategory", () => {
  it("is flagged when any layer is flagged", () => {
    expect(classifyFarmInCategory(["ok", "flagged"])).toBe("flagged");
    expect(classifyFarmInCategory(["unknown", "flagged"])).toBe("flagged");
  });

  it("is ok when a layer is ok and none is flagged, whatever the others", () => {
    expect(classifyFarmInCategory(["ok", "unknown"])).toBe("ok");
    expect(classifyFarmInCategory(["ok", "ok"])).toBe("ok");
  });

  it("is unknown when no layer is ok or flagged", () => {
    expect(classifyFarmInCategory(["unknown", "unknown"])).toBe("unknown");
    expect(classifyFarmInCategory([])).toBe("unknown");
  });
});

describe("groupLayersByCategory", () => {
  const frontier = makeFrontierCategory();
  const protectedAreas = makeCategory({ id: "protected-areas" });
  const categories = [makeCategory(), protectedAreas, frontier];

  it("groups in the categories' order, layers by id, and leaves empty ones out", () => {
    const upra = makeMap({ id: 5, categoryId: frontier.id });
    const tmf = makeMap({ id: 2 });
    const gfw = makeMap({ id: 1 });
    const groups = groupLayersByCategory([upra, tmf, gfw], categories);
    expect(groups.map(({ category }) => category?.id)).toEqual([
      "deforestation",
      "agricultural_frontier",
    ]);
    expect(groups[0].layers.map(({ id }) => id)).toEqual([1, 2]);
  });

  it("puts layers of a missing category last, with no category", () => {
    const orphan = makeMap({ id: 3, categoryId: "gone" });
    const groups = groupLayersByCategory([orphan, makeMap({ id: 1 })], categories);
    expect(groups.at(-1)).toEqual({ category: null, layers: [orphan] });
  });
});
