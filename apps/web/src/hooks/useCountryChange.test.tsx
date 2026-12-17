import type { ReactNode, SetStateAction } from "react";
import { act } from "@testing-library/react";
import { describe, expect, it, vi, type Mock } from "vitest";
import type { DataContextValue } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import { makeFarm, makeMap, makeMapResults, makeValidationResults } from "@/test/factories";
import { router, setPathname } from "@/test/navigation";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useCountryChange } from "./useCountryChange";

/** The value a setter spy was given, applied to `prev` when it is an updater. */
const nextState = <T,>(setter: unknown, prev: T): T => {
  const [action] = (setter as Mock<(action: SetStateAction<T>) => void>).mock.calls[0];
  return typeof action === "function" ? (action as (prev: T) => T)(prev) : action;
};

const beforeAnalysis = (overrides: Partial<DataContextValue> = {}) =>
  makeDataContext({ selectedCountry: "CR", ...overrides });

const validation = () => makeValidationResults({ F01: FarmValidationStatus.VALID });

/** Farms validated under CR, before an analysis. */
const withValidation = () =>
  beforeAnalysis({
    farmsData: [makeFarm({ id: "F01", country: "CR" })],
    polygonsValidationResults: validation(),
  });

const openSnackbar = vi.fn();
const withSnackbar = ({ children }: { children: ReactNode }) => (
  <SnackbarContext.Provider value={{ openSnackbar }}>{children}</SnackbarContext.Provider>
);

describe("useCountryChange", () => {
  it("only navigates when the country doesn't change", async () => {
    const { result, context } = await renderHookWithData(useCountryChange, {
      context: beforeAnalysis(),
    });

    act(() => result.current.requestCountryChange("CR", { navigateTo: "/polygons-validation" }));

    expect(router.push).toHaveBeenCalledWith("/polygons-validation");
    expect(context.setSelectedCountry).not.toHaveBeenCalled();
  });

  it("changes at once before an analysis, keeping the farms and dropping their validation", async () => {
    const { result, context } = await renderHookWithData(useCountryChange, {
      context: beforeAnalysis(),
    });

    act(() => result.current.requestCountryChange("PE"));

    expect(context.setSelectedCountry).toHaveBeenCalledWith("PE");
    expect(result.current.pendingCountry).toBeNull();
    expect(router.push).not.toHaveBeenCalled();

    const map = makeMap();
    expect(
      nextState(context.setTerritorialAnalysisParams, {
        polygonsSubset: "valid" as const,
        excludedFarms: [],
        countryAlerts: [],
        selectedMaps: [map],
      })
    ).toEqual({ polygonsSubset: "valid", selectedMaps: [], excludedFarms: [], countryAlerts: [] });
    // The layers being chosen on stage 2 were the other country's.
    expect(context.setAnalysisDraft).toHaveBeenCalledWith(null);
    // Its country alerts were computed for the previous country.
    expect(context.setPolygonsValidationResults).toHaveBeenCalledWith(null);
    // The comments were written for the farms of the previous country.
    expect(context.setResultComments).toHaveBeenCalledWith({});
    expect(
      nextState(context.setFarmsData, [makeFarm({ country: "CR" })])?.map((f) => f.country)
    ).toEqual(["PE"]);
    expect(nextState(context.setFarmsData, null)).toBeNull();

    const report = nextState(context.setReportGenerationParams, {
      ...context.reportGenerationParams,
      seeded: true,
      selectedMaps: [map],
      selectedFarms: [makeFarm({ country: "CR" })],
    });
    expect(report.selectedMaps).toEqual([]);
    expect(report.seeded).toBe(false);
    expect(report.selectedFarms.map((f) => f.country)).toEqual(["PE"]);
  });

  it("navigates after changing when asked to", async () => {
    const { result } = await renderHookWithData(useCountryChange, {
      context: beforeAnalysis(),
    });

    act(() => result.current.requestCountryChange("PE", { navigateTo: "/polygons-validation" }));

    expect(router.push).toHaveBeenCalledWith("/polygons-validation");
  });

  describe("when the change drops a validation", () => {
    it("goes to the upload page from the validation results page", async () => {
      setPathname("/polygons-validation");
      const { result, context } = await renderHookWithData(useCountryChange, {
        context: withValidation(),
        wrapper: withSnackbar,
      });

      act(() => result.current.requestCountryChange("PE"));

      expect(router.push).toHaveBeenCalledOnce();
      expect(router.push).toHaveBeenCalledWith("/polygons-validation/upload-data");
      expect(context.setPolygonsValidationResults).toHaveBeenCalledWith(null);
      // The farms stay loaded, ready to be validated again.
      expect(
        nextState(context.setFarmsData, context.farmsData)?.map(({ id, country }) => [id, country])
      ).toEqual([["F01", "PE"]]);
    });

    it("keeps the language on the way back", async () => {
      setPathname("/en/polygons-validation");
      const { result } = await renderHookWithData(useCountryChange, {
        context: withValidation(),
        locale: "en",
        wrapper: withSnackbar,
      });

      act(() => result.current.requestCountryChange("PE"));

      expect(router.push).toHaveBeenCalledWith("/en/polygons-validation/upload-data");
    });

    it("tells the user the validation was cleared, and stays on a stage 2 page", async () => {
      setPathname("/territorial-analysis/layers");
      const { result } = await renderHookWithData(useCountryChange, {
        context: withValidation(),
        wrapper: withSnackbar,
      });

      act(() => result.current.requestCountryChange("PE"));

      expect(openSnackbar).toHaveBeenCalledOnce();
      expect(openSnackbar).toHaveBeenCalledWith({
        type: "info",
        message:
          "Cambiaste el país a Perú. Valida tus polígonos de nuevo: la validación anterior revisaba otro país.",
      });
      expect(router.push).not.toHaveBeenCalled();
    });

    it("neither notifies nor navigates without a validation", async () => {
      setPathname("/polygons-validation");
      const { result } = await renderHookWithData(useCountryChange, {
        context: beforeAnalysis({ farmsData: [makeFarm({ country: "CR" })] }),
        wrapper: withSnackbar,
      });

      act(() => result.current.requestCountryChange("PE"));

      expect(openSnackbar).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    it("lets an explicit destination win over the upload page", async () => {
      setPathname("/polygons-validation");
      const { result } = await renderHookWithData(useCountryChange, {
        context: withValidation(),
        wrapper: withSnackbar,
      });

      act(() =>
        result.current.requestCountryChange("PE", { navigateTo: "/territorial-analysis" })
      );

      expect(router.push).toHaveBeenCalledOnce();
      expect(router.push).toHaveBeenCalledWith("/territorial-analysis");
    });
  });

  describe("after an analysis", () => {
    const afterAnalysis = () =>
      beforeAnalysis({ territorialAnalysisResults: [makeMapResults(1, { F01: 0 })] });

    it("waits for the user to confirm a restart", async () => {
      setPathname("/polygons-validation");
      const { result, context } = await renderHookWithData(useCountryChange, {
        context: { ...afterAnalysis(), polygonsValidationResults: validation() },
        wrapper: withSnackbar,
      });

      act(() => result.current.requestCountryChange("PE", { navigateTo: "/polygons-validation" }));

      expect(result.current.pendingCountry).toBe("PE");
      expect(context.setSelectedCountry).not.toHaveBeenCalled();
      expect(context.setFarmsData).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
      // The restart modal explains it: no notice.
      expect(openSnackbar).not.toHaveBeenCalled();
    });

    it("restarts on confirmation and goes to the start page", async () => {
      const { result, context } = await renderHookWithData(useCountryChange, {
        context: afterAnalysis(),
      });

      act(() => result.current.requestCountryChange("PE"));
      act(() => result.current.confirmRestart());

      expect(context.resetAnalysis).toHaveBeenCalledOnce();
      expect(context.setSelectedCountry).toHaveBeenCalledWith("PE");
      expect(router.push).toHaveBeenCalledWith("/");
      expect(result.current.pendingCountry).toBeNull();
    });

    it("goes to the start page in English after a restart in English", async () => {
      const { result } = await renderHookWithData(useCountryChange, {
        context: afterAnalysis(),
        locale: "en",
      });

      act(() => result.current.requestCountryChange("PE"));
      act(() => result.current.confirmRestart());

      expect(router.push).toHaveBeenCalledWith("/en");
    });

    it("keeps everything when the restart is cancelled", async () => {
      const { result, context } = await renderHookWithData(useCountryChange, {
        context: afterAnalysis(),
      });

      act(() => result.current.requestCountryChange("PE"));
      act(() => result.current.cancelRestart());

      expect(result.current.pendingCountry).toBeNull();
      expect(context.resetAnalysis).not.toHaveBeenCalled();
      expect(context.setSelectedCountry).not.toHaveBeenCalled();
    });

    it("does nothing on confirmation without a pending country", async () => {
      const { result, context } = await renderHookWithData(useCountryChange, {
        context: afterAnalysis(),
      });

      act(() => result.current.confirmRestart());

      expect(context.resetAnalysis).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });
  });
});
