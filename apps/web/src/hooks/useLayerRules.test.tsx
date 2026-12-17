import { describe, expect, it } from "vitest";
import { makeCategory, makeFrontierCategory, makeMap } from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useLayerRules } from "./useLayerRules";

const frontier = makeFrontierCategory();
const gfw = makeMap({ id: 1 });
const upra = makeMap({ id: 5, categoryId: frontier.id });
const orphan = makeMap({ id: 9, categoryId: "gone" });

describe("useLayerRules", () => {
  it("reads each analysed layer with its category's rule", async () => {
    const { result } = await renderHookWithData(() => useLayerRules(), {
      context: makeDataContext({
        territorialAnalysisParams: {
          polygonsSubset: "valid",
          excludedFarms: [],
          countryAlerts: [],
          selectedMaps: [gfw, upra, orphan],
        },
        availableCategories: [makeCategory(), frontier],
      }),
    });

    expect(result.current(5)).toEqual({
      category: frontier,
      rule: { polarity: "required", thresholdPercentage: 5 },
      layer: upra,
    });
    expect(result.current(1).layer).toBe(gfw);
    expect(result.current(1).rule).toEqual({
      polarity: "avoid",
      thresholdPercentage: 0,
    });
    // Missing category, or a layer that isn't in the analysis: no rule.
    expect(result.current(9)).toEqual({ category: null, rule: null, layer: orphan });
    expect(result.current(42)).toEqual({ category: null, rule: null, layer: null });
    expect(result.current(42).layer).toBeNull();
    expect(result.current(null)).toEqual({ category: null, rule: null, layer: null });
  });
});
