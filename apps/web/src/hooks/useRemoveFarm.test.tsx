import type { SetStateAction } from "react";
import { act } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import type { DataContextValue } from "@/context/DataContext";
import type { FarmRow } from "@/interfaces/FarmRow";
import { makeFarm, makeMapResults } from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import type { ExcelSource, ManualSource } from "@/utils/uploadSources";
import { useRemoveFarm } from "./useRemoveFarm";

/** An updater given to a setter spy, applied to `prev`. */
const applied = <T,>(setter: unknown, prev: T): T => {
  const [action] = (setter as Mock<(action: SetStateAction<T>) => void>).mock.calls[0];
  return typeof action === "function" ? (action as (prev: T) => T)(prev) : action;
};

const row = (id: string) => ({ id }) as FarmRow;

const EXCEL: ExcelSource = {
  kind: "excel",
  key: "excel-1",
  removedRows: [],
  name: "fincas.xlsx",
  file: new File([""], "fincas.xlsx"),
  readFor: "CO",
  readWith: null,
  rows: ["F1", "F2", "F3"].map(row),
  errorMessages: [],
  missingColumnErrors: [],
  rowProblems: [],
  withoutCoordinates: false,
  repeatedIdText: () => "",
  notices: [],
};

const FARMS = ["F1", "F2", "F3"].map((id) => makeFarm({ id }));

const loaded = (overrides: Partial<DataContextValue> = {}) =>
  makeDataContext({
    farmsData: FARMS,
    polygonsValidationResults: {
      farmResults: FARMS.map(({ id }) => ({ farmId: id, status: "NOT_VALID" as const })),
      countryAlerts: [],
      inconsistencies: [],
    },
    uploadSources: [EXCEL],
    uploadSourcesRevision: 7,
    farmsSourcesRevision: 7,
    territorialAnalysisResults: [makeMapResults(1, { F1: 0.1 })],
    ...overrides,
  });

const remove = async (context: DataContextValue, farmId: string) => {
  const { result } = await renderHookWithData(useRemoveFarm, { context });
  act(() => result.current(farmId));
};

describe("useRemoveFarm", () => {
  it("removes the farm from the list, the farms and the results, and outdates the analysis", async () => {
    const context = loaded();

    await remove(context, "F2");

    const [list] = (context.setUploadSources as Mock).mock.calls[0];
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: "excel-1", removedRows: [1] });
    expect(context.setFarmsSourcesRevision).toHaveBeenCalledWith(8);
    expect(applied(context.setFarmsData, FARMS).map(({ id }) => id)).toEqual(["F1", "F3"]);
    const results = applied(
      context.setPolygonsValidationResults,
      context.polygonsValidationResults
    );
    expect(results?.farmResults.map(({ farmId }) => farmId)).toEqual(["F1", "F3"]);
    expect(context.invalidateAnalysis).toHaveBeenCalledTimes(1);
  });

  it("drops the removed farm's comment and keeps the others", async () => {
    const context = loaded({ resultComments: { F1: "a", F2: "b" } });

    await remove(context, "F2");

    expect(applied(context.setResultComments, context.resultComments)).toEqual({ F1: "a" });
  });

  it("leaves a list that changed since the farms were loaded as it is", async () => {
    const context = loaded({ farmsSourcesRevision: 6 });

    await remove(context, "F2");

    expect(context.setUploadSources).not.toHaveBeenCalled();
    expect(context.setFarmsSourcesRevision).not.toHaveBeenCalled();
    expect(context.setFarmsData).toHaveBeenCalledTimes(1);
    expect(context.setPolygonsValidationResults).toHaveBeenCalledTimes(1);
  });

  it("leaves the list as it is when it doesn't line up with the farms", async () => {
    const context = loaded({
      uploadSources: [{ kind: "manual", key: "m-1", row: row("F9") } as ManualSource],
    });

    await remove(context, "F2");

    expect(context.setUploadSources).not.toHaveBeenCalled();
    expect(context.setFarmsData).toHaveBeenCalledTimes(1);
  });

  it("doesn't touch the analysis when there is none", async () => {
    const context = loaded({ territorialAnalysisResults: null });

    await remove(context, "F2");

    expect(context.invalidateAnalysis).not.toHaveBeenCalled();
  });
});
