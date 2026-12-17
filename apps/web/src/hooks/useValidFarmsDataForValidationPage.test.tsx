import { describe, expect, it } from "vitest";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import { makeFarm, makeValidationResults } from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useValidFarmsDataForValidationPage } from "./useValidFarmsDataForValidationPage";

describe("useValidFarmsDataForValidationPage", () => {
  it("keeps every farm that didn't fail validation", async () => {
    const { result } = await renderHookWithData(useValidFarmsDataForValidationPage, {
      context: makeDataContext({
        farmsData: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" }), makeFarm({ id: "F03" })],
        polygonsValidationResults: makeValidationResults({
          F01: FarmValidationStatus.VALID_MANUALLY,
          F02: FarmValidationStatus.NOT_VALID,
        }),
      }),
    });

    expect(result.current.farmsData.map(({ id }) => id)).toEqual(["F01", "F03"]);
  });

  it("returns no farms before a file is loaded", async () => {
    const { result } = await renderHookWithData(useValidFarmsDataForValidationPage);

    expect(result.current.farmsData).toEqual([]);
  });
});
