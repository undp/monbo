import { describe, expect, it } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { makeCategory, makeFarm, makeMap, makeMapResults, makeRuntimeConfig } from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useResultCountsByMap } from "./useResultCountsByMap";

const small = makeFarm({ id: "F01", polygon: { ...makeFarm().polygon, area: 40 } });
const regular = makeFarm({ id: "F02" });

const readCounts = async (
  farms: ReturnType<typeof makeFarm>[],
  maps: Record<string, number | null>[],
  categories = [makeCategory()]
) => {
  const { result } = await renderHookWithData(useResultCountsByMap, {
    context: makeDataContext({
      farmsData: farms,
      territorialAnalysisParams: {
        polygonsSubset: "all",
        excludedFarms: [],
        countryAlerts: [],
        selectedMaps: maps.map((_, index) => makeMap({ id: index + 1 })),
      },
      territorialAnalysisResults: maps.map((values, index) =>
        makeMapResults(index + 1, values)
      ),
      availableCategories: categories,
    }),
  });
  return result.current;
};

describe("useResultCountsByMap", () => {
  it("counts each result with the category's threshold, and the three add up to the farms", async () => {
    // The category's threshold (1), not the global one, decides.
    setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 50, overlapThresholdPercentage: 1 }));
    const category = makeCategory({ thresholdPercentage: 1 });
    const farms = ["F01", "F02", "F03", "F04"].map((id) => makeFarm({ id }));

    const counts = await readCounts(
      farms,
      [
        // 0.004 is below the 1% threshold: free, as the table cell and the map say.
        { F01: 0, F02: 0.004, F03: 0.05, F04: null },
        { F01: null, F02: null, F03: null, F04: null },
      ],
      [category]
    );

    expect(counts).toEqual([
      { mapId: 1, attr: "map_1", category, counts: { ok: 2, flagged: 1, unknown: 1 } },
      { mapId: 2, attr: "map_2", category, counts: null },
    ]);
    const [{ counts: first }] = counts;
    expect(first!.ok + first!.flagged + first!.unknown).toBe(farms.length);
  });

  it("counts a farm smaller than the layer's pixel as unknown, not ok", async () => {
    const [{ counts }] = await readCounts([small, regular], [{ F01: 0, F02: 0 }]);
    expect(counts).toEqual({ ok: 1, flagged: 0, unknown: 1 });
  });

  it("is null when every farm is not assessable or without a result", async () => {
    expect((await readCounts([small], [{ F01: 0 }]))[0].counts).toBeNull();
    expect((await readCounts([small, regular], [{ F01: 0, F02: null }]))[0].counts).toBeNull();
  });

  it("is null for a layer without a category", async () => {
    const [{ counts, category }] = await readCounts([regular], [{ F02: 0 }], []);
    expect(category).toBeNull();
    expect(counts).toBeNull();
  });
});
