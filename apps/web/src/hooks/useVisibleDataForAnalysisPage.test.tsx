import { describe, expect, it } from "vitest";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import {
  makeFarm,
  makeMap,
  makeMapResults,
  makeValidationResults,
} from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import type { DataContextValue } from "@/context/DataContext";
import type { ExcludedFarm } from "@/utils/analysisExclusions";
import { useVisibleDataForAnalysisPage } from "./useVisibleDataForAnalysisPage";

// F02 was left out of the analysis; F03 has no status (kept as valid).
const farms = [makeFarm({ id: "F01" }), makeFarm({ id: "F02" }), makeFarm({ id: "F03" })];
const results = [
  makeMapResults(1, { F01: 0.1, F02: 0.2, F03: 0 }, 4),
  makeMapResults(2, { F01: 0.3, F02: 0.4, F03: 0.5 }),
];
const leftOut = (farmId: string): ExcludedFarm => ({ farmId, reason: { kind: "overlap" } });

const context = (
  polygonsSubset: DataContextValue["territorialAnalysisParams"]["polygonsSubset"],
  excludedFarms: ExcludedFarm[] = [],
  overrides: Partial<DataContextValue> = {}
) =>
  makeDataContext({
    farmsData: farms,
    polygonsValidationResults: makeValidationResults({
      F01: FarmValidationStatus.VALID,
      F02: FarmValidationStatus.NOT_VALID,
    }),
    territorialAnalysisParams: {
      polygonsSubset,
      selectedMaps: [makeMap({ id: 1 })],
      excludedFarms,
      countryAlerts: [],
    },
    territorialAnalysisResults: results,
    ...overrides,
  });

const ids = (items: { id: string }[]) => items.map(({ id }) => id);
const farmIds = (items: { farmId: string }[]) => items.map(({ farmId }) => farmId);

describe("useVisibleDataForAnalysisPage", () => {
  it("hides the farms the analysis left out, and their results", async () => {
    const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
      context: context("valid", [leftOut("F02")]),
    });

    expect(ids(result.current.farmsData)).toEqual(["F01", "F03"]);
    expect(farmIds(result.current.territorialAnalysisResults[0].farmResults)).toEqual([
      "F01",
      "F03",
    ]);
  });

  it("hides a farm left out of an all-polygons analysis for its geometry", async () => {
    const geometry: ExcludedFarm = {
      farmId: "F02",
      reason: {
        kind: "geometry",
        inconsistency: {
          type: "invalid_geometry",
          farmIds: ["F02"],
          data: { reason: "Self-intersection" },
        },
      },
    };
    const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
      context: context("all", [geometry]),
    });

    expect(ids(result.current.farmsData)).toEqual(["F01", "F03"]);
  });

  it("keeps a left-out farm hidden after it is validated manually", async () => {
    const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
      context: context("valid", [leftOut("F02")], {
        polygonsValidationResults: makeValidationResults({
          F01: FarmValidationStatus.VALID,
          F02: FarmValidationStatus.VALID_MANUALLY,
        }),
      }),
    });

    expect(ids(result.current.farmsData)).toEqual(["F01", "F03"]);
  });

  it.each(["all", "valid", null] as const)(
    "shows a farm that wasn't left out whatever its status now, with polygonsSubset %s",
    async (subset) => {
      const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
        context: context(subset),
      });

      expect(ids(result.current.farmsData)).toEqual(["F01", "F02", "F03"]);
    }
  );

  it("keeps only the selected layers' results, with their version", async () => {
    const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
      context: context("all"),
    });

    expect(result.current.territorialAnalysisResults).toEqual([
      makeMapResults(1, { F01: 0.1, F02: 0.2, F03: 0 }, 4),
    ]);
  });

  it("shows nothing before an analysis", async () => {
    const { result } = await renderHookWithData(useVisibleDataForAnalysisPage, {
      context: context("valid", [], { territorialAnalysisResults: null }),
    });

    expect(result.current).toEqual({ farmsData: [], territorialAnalysisResults: [] });
  });
});
