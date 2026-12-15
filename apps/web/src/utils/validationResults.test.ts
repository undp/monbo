import { describe, expect, it } from "vitest";
import { makeFarm } from "@/test/factories";
import type {
  CountryAlert,
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import {
  farmValidationViews,
  manualValidationsOf,
  countByKind,
  countByTab,
  countsInKpi,
  defaultValidationTab,
  parseValidationTab,
  reconcileManualValidations,
  withFarmStatus,
  withoutFarm,
} from "./validationResults";

const overlap = (a: string, b: string, area = 1200): InconsistentPolygonData => ({
  type: "overlap",
  farmIds: [a, b],
  data: {
    area,
    center: { lat: 0, lng: 0 },
    parts: [],
    percentage: 0.4,
    criticality: "MEDIUM",
  },
});

const invalid = (id: string): InconsistentPolygonData => ({
  type: "invalid_geometry",
  farmIds: [id],
  data: { reason: "Self-intersection" },
});

const results = (
  statuses: Record<string, "VALID" | "VALID_MANUALLY" | "NOT_VALID">,
  inconsistencies: InconsistentPolygonData[] = []
): ValidateFarmsResponse => ({
  farmResults: Object.entries(statuses).map(([farmId, status]) => ({
    farmId,
    status,
  })),
  inconsistencies,
  countryAlerts: [],
});

const statusOf = (response: ValidateFarmsResponse, farmId: string) =>
  response.farmResults.find((result) => result.farmId === farmId)?.status;

describe("farmValidationViews", () => {
  it("gives each farm one status, in upload order", () => {
    const farms = ["A", "B", "C", "D", "E"].map((id) => makeFarm({ id }));
    const views = farmValidationViews(
      farms,
      results(
        { A: "VALID", B: "NOT_VALID", C: "NOT_VALID", D: "VALID_MANUALLY", E: "NOT_VALID" },
        // E's overlap can't come from the API (an invalid farm is left out of the
        // overlap check); it is here to show the geometry error decides
        [overlap("B", "C"), overlap("C", "D"), invalid("E"), overlap("E", "B")]
      )
    );

    expect(views.map(({ farm, kind }) => [farm.id, kind])).toEqual([
      ["A", "ready"],
      ["B", "overlap"],
      ["C", "overlap"],
      ["D", "validatedManually"],
      ["E", "geometryError"],
    ]);
  });

  it("treats a point over 4 ha as a geometry error", () => {
    const [view] = farmValidationViews(
      [makeFarm({ id: "A" })],
      results({ A: "NOT_VALID" }, [
        {
          type: "point_area_over_limit",
          farmIds: ["A"],
          data: { areaHectares: 5, maxAreaHectares: 4 },
        },
      ])
    );

    expect(view.kind).toBe("geometryError");
    expect(countsInKpi(view, "error")).toBe(true);
  });

  it("lists every overlap of a farm, seen from that farm", () => {
    const views = farmValidationViews(
      ["A", "B", "C"].map((id) => makeFarm({ id })),
      results({ A: "NOT_VALID", B: "NOT_VALID", C: "NOT_VALID" }, [
        overlap("A", "B", 500),
        overlap("C", "A", 700),
      ])
    );

    expect(views[0].overlaps.map(({ neighbourId, data }) => [neighbourId, data.area])).toEqual([
      ["B", 500],
      ["C", 700],
    ]);
    expect(views[1].overlaps.map(({ neighbourId }) => neighbourId)).toEqual(["A"]);
  });

  it("calls a farm without inconsistencies ready", () => {
    const [view] = farmValidationViews([makeFarm({ id: "A" })], results({ A: "VALID" }));

    expect(view.kind).toBe("ready");
    expect(view.geometryInconsistency).toBeNull();
  });
});

const outside = (farmId: string): CountryAlert => ({
  type: "outside_declared_country",
  farmId,
  declaredCountry: "PE",
  detectedCountry: null,
});

const withAlerts = (
  response: ValidateFarmsResponse,
  countryAlerts: CountryAlert[]
): ValidateFarmsResponse => ({ ...response, countryAlerts });

describe("country alerts", () => {
  it("leave a valid farm ready, in the valid tab and the ready card only", () => {
    const [view] = farmValidationViews(
      [makeFarm({ id: "A" })],
      withAlerts(results({ A: "VALID" }), [outside("A")])
    );

    expect(view.countryAlert).toEqual(outside("A"));
    expect(view.kind).toBe("ready");
    expect(countsInKpi(view, "ready")).toBe(true);
    expect(countsInKpi(view, "overlap")).toBe(false);
    expect(countsInKpi(view, "error")).toBe(false);
    expect(countByKind([view])).toEqual({ ready: 1, review: 0, error: 0 });
  });

  it("leave an overlapped farm an overlap, with its alert", () => {
    const [view] = farmValidationViews(
      [makeFarm({ id: "A" }), makeFarm({ id: "B" })],
      withAlerts(results({ A: "NOT_VALID", B: "NOT_VALID" }, [overlap("A", "B")]), [
        outside("A"),
      ])
    );

    expect(view.kind).toBe("overlap");
    expect(view.countryAlert).toEqual(outside("A"));
  });

  it("are null for a farm without one", () => {
    const views = farmValidationViews(
      [makeFarm({ id: "A" }), makeFarm({ id: "B" })],
      withAlerts(results({ A: "VALID", B: "VALID" }), [outside("A")])
    );

    expect(views.map(({ countryAlert }) => countryAlert?.farmId ?? null)).toEqual([
      "A",
      null,
    ]);
  });

  it("are kept by withFarmStatus and reconcileManualValidations", () => {
    const alerts = [outside("A")];
    const base = withAlerts(results({ A: "NOT_VALID" }), alerts);

    expect(withFarmStatus(base, "A", "VALID_MANUALLY").countryAlerts).toEqual(alerts);
    expect(
      reconcileManualValidations(new Map(), base, [makeFarm({ id: "A" })]).results
        .countryAlerts
    ).toEqual(alerts);
  });
});

describe("withFarmStatus", () => {
  it("changes only that farm", () => {
    const changed = withFarmStatus(
      results({ A: "NOT_VALID", B: "NOT_VALID" }, [overlap("A", "B")]),
      "A",
      "VALID_MANUALLY"
    );

    expect(statusOf(changed, "A")).toBe("VALID_MANUALLY");
    expect(statusOf(changed, "B")).toBe("NOT_VALID");
  });
});

describe("withoutFarm", () => {
  const before = (): ValidateFarmsResponse =>
    results(
      {
        A: "NOT_VALID",
        B: "VALID_MANUALLY",
        C: "NOT_VALID",
        D: "NOT_VALID",
        E: "NOT_VALID",
      },
      [overlap("A", "B"), overlap("A", "C"), overlap("C", "D"), invalid("E")]
    );

  it("drops the farm and its overlaps, and frees the farms left without one", () => {
    const left = withoutFarm(before(), "A");

    expect(left.farmResults.map(({ farmId }) => farmId)).toEqual(["B", "C", "D", "E"]);
    expect(statusOf(left, "B")).toBe("VALID");
    expect(statusOf(left, "C")).toBe("NOT_VALID");
    expect(statusOf(left, "D")).toBe("NOT_VALID");
    expect(statusOf(left, "E")).toBe("NOT_VALID");
    expect(left.inconsistencies).toEqual([overlap("C", "D"), invalid("E")]);
  });

  it("drops the alert of the removed farm and keeps the others'", () => {
    const left = withoutFarm(
      withAlerts(results({ A: "VALID", B: "VALID" }), [outside("A"), outside("B")]),
      "A"
    );

    expect(left.countryAlerts).toEqual([outside("B")]);
  });

  it("keeps the manual validation of a farm that still overlaps another", () => {
    const left = withoutFarm(
      results({ A: "NOT_VALID", B: "VALID_MANUALLY", C: "NOT_VALID" }, [
        overlap("A", "B"),
        overlap("B", "C"),
      ]),
      "A"
    );

    expect(statusOf(left, "B")).toBe("VALID_MANUALLY");
    expect(statusOf(left, "C")).toBe("NOT_VALID");
  });
});

describe("reconcileManualValidations", () => {
  // Each letter is one polygon: its geometry stays, its ID can change
  const farm = (id: string, polygon: string) =>
    makeFarm({
      id,
      polygon: {
        type: "point",
        areaEstimated: false,
        area: 10000,
        details: { center: { lat: polygon.charCodeAt(0), lng: 0 }, radius: 56 },
      },
    });
  const farmsOf = (ids: Record<string, string>) =>
    Object.entries(ids).map(([id, polygon]) => farm(id, polygon));

  const before = manualValidationsOf(
    results({ A: "VALID_MANUALLY", B: "NOT_VALID", C: "VALID" }, [overlap("A", "B")]),
    farmsOf({ A: "a", B: "b", C: "c" })
  );

  it("keeps a validation when the farm overlaps the same farms", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", B: "NOT_VALID", C: "VALID", N: "VALID" }, [
        overlap("B", "A"),
      ]),
      farmsOf({ A: "a", B: "b", C: "c", N: "n" })
    );

    expect(statusOf(reconciled, "A")).toBe("VALID_MANUALLY");
    expect(statusOf(reconciled, "B")).toBe("NOT_VALID");
    expect(dropped).toBe(0);
  });

  it("drops it when a new farm overlaps the validated one", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", B: "NOT_VALID", N: "NOT_VALID" }, [
        overlap("A", "B"),
        overlap("N", "A"),
      ]),
      farmsOf({ A: "a", B: "b", N: "n" })
    );

    expect(statusOf(reconciled, "A")).toBe("NOT_VALID");
    expect(dropped).toBe(1);
  });

  it("takes the API's status when the neighbour was deleted", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "VALID", C: "VALID" }),
      farmsOf({ A: "a", C: "c" })
    );

    expect(statusOf(reconciled, "A")).toBe("VALID");
    // Nothing left to review
    expect(dropped).toBe(0);
  });

  it("drops it when the farm now has a geometry error", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", B: "NOT_VALID" }, [overlap("A", "B"), invalid("A")]),
      farmsOf({ A: "a", B: "b" })
    );

    expect(statusOf(reconciled, "A")).toBe("NOT_VALID");
    expect(dropped).toBe(1);
  });

  it("doesn't restore it when the farm now has holes", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", B: "NOT_VALID" }, [
        overlap("A", "B"),
        { type: "polygon_with_holes", farmIds: ["A"], data: { holes: 1 } },
      ]),
      farmsOf({ A: "a", B: "b" })
    );

    expect(statusOf(reconciled, "A")).toBe("NOT_VALID");
    expect(dropped).toBe(1);
  });

  it("follows the polygon when the API gives it another ID", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ "A-2": "NOT_VALID", "B-2": "NOT_VALID" }, [overlap("A-2", "B-2")]),
      farmsOf({ "A-2": "a", "B-2": "b" })
    );

    expect(statusOf(reconciled, "A-2")).toBe("VALID_MANUALLY");
    expect(dropped).toBe(0);
  });

  it("never moves a validation to the farm that takes its ID", () => {
    // Farms without IDs, numbered by position, in a row: each overlaps the next.
    // C (3) is validated, then A is deleted, so D becomes 3 with C's neighbours' IDs.
    const chain = (ids: string[]) =>
      ids.slice(1).map((id, index) => overlap(ids[index], id));
    const validatedC = manualValidationsOf(
      results(
        { 1: "NOT_VALID", 2: "NOT_VALID", 3: "VALID_MANUALLY", 4: "NOT_VALID", 5: "NOT_VALID" },
        chain(["1", "2", "3", "4", "5"])
      ),
      farmsOf({ 1: "a", 2: "b", 3: "c", 4: "d", 5: "e" })
    );

    const { results: reconciled, dropped } = reconcileManualValidations(
      validatedC,
      results(
        { 1: "NOT_VALID", 2: "NOT_VALID", 3: "NOT_VALID", 4: "NOT_VALID" },
        chain(["1", "2", "3", "4"])
      ),
      farmsOf({ 1: "b", 2: "c", 3: "d", 4: "e" })
    );

    // C, now 2, still overlaps B and D: it stays validated. D, now 3, does not
    // inherit C's validation through the ID
    expect(statusOf(reconciled, "2")).toBe("VALID_MANUALLY");
    expect(statusOf(reconciled, "3")).toBe("NOT_VALID");
    expect(dropped).toBe(0);
  });

  it("keeps it for the same polygon at another position", () => {
    const validatedC = manualValidationsOf(
      results({ 1: "VALID", 2: "NOT_VALID", 3: "VALID_MANUALLY" }, [overlap("2", "3")]),
      farmsOf({ 1: "a", 2: "b", 3: "c" })
    );

    const { results: reconciled, dropped } = reconcileManualValidations(
      validatedC,
      results({ 1: "NOT_VALID", 2: "NOT_VALID" }, [overlap("1", "2")]),
      farmsOf({ 1: "b", 2: "c" })
    );

    expect(statusOf(reconciled, "2")).toBe("VALID_MANUALLY");
    expect(dropped).toBe(0);
  });

  it("doesn't restore it when two farms share the validated geometry", () => {
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", "A-copy": "NOT_VALID", B: "NOT_VALID" }, [
        overlap("A", "B"),
      ]),
      farmsOf({ A: "a", "A-copy": "a", B: "b" })
    );

    expect(statusOf(reconciled, "A")).toBe("NOT_VALID");
    expect(statusOf(reconciled, "A-copy")).toBe("NOT_VALID");
    // One validation was lost, whatever the number of copies
    expect(dropped).toBe(1);
  });

  it("counts it when the polygon changed: its ID is listed on another geometry", () => {
    // A drawn farm edited, or a file with fixed coordinates
    const { results: reconciled, dropped } = reconcileManualValidations(
      before,
      results({ A: "NOT_VALID", B: "NOT_VALID" }, [overlap("A", "B")]),
      farmsOf({ A: "z", B: "b" })
    );

    expect(statusOf(reconciled, "A")).toBe("NOT_VALID");
    expect(dropped).toBe(1);
  });

  it("doesn't count a changed polygon that needs no review now", () => {
    const { dropped } = reconcileManualValidations(
      before,
      results({ A: "VALID", B: "VALID" }),
      farmsOf({ A: "z", B: "b" })
    );

    expect(dropped).toBe(0);
  });
});

describe("the summary cards and the tabs", () => {
  const views = farmValidationViews(
    ["A", "B", "C", "D"].map((id) => makeFarm({ id })),
    results({ A: "VALID", B: "NOT_VALID", C: "NOT_VALID", D: "VALID_MANUALLY" }, [
      overlap("B", "D"),
      invalid("C"),
    ])
  );
  const idsOf = (kpi: "ready" | "overlap" | "error") =>
    views.filter((view) => countsInKpi(view, kpi)).map(({ farm }) => farm.id);

  it("counts a farm validated manually as ready, not as overlapping", () => {
    expect(idsOf("ready")).toEqual(["A", "D"]);
    expect(idsOf("overlap")).toEqual(["B"]);
    expect(idsOf("error")).toEqual(["C"]);
  });

  it("reads only the three tabs of the URL", () => {
    ["ready", "overlap", "error"].forEach((value) =>
      expect(parseValidationTab(value)).toBe(value)
    );
    ["valid", "inconsistent", "x", null].forEach((value) =>
      expect(parseValidationTab(value)).toBeNull()
    );
  });

  it("opens on overlap, else on error, else on ready", () => {
    expect(defaultValidationTab(views)).toBe("overlap");
    expect(defaultValidationTab([views[0], views[2], views[3]])).toBe("error");
    expect(defaultValidationTab([views[0], views[3]])).toBe("ready");
    expect(defaultValidationTab([])).toBe("ready");
  });
});

describe("countByKind", () => {
  it("counts each farm once: ready, to review or with an error", () => {
    const ids = ["V1", "V2", "V3", "V4", "V5", "V6", "M", "O1", "O2", "E"];
    const views = farmValidationViews(
      ids.map((id) => makeFarm({ id })),
      results(
        {
          V1: "VALID",
          V2: "VALID",
          V3: "VALID",
          V4: "VALID",
          V5: "VALID",
          V6: "VALID",
          M: "VALID_MANUALLY",
          O1: "NOT_VALID",
          O2: "NOT_VALID",
          E: "NOT_VALID",
        },
        [overlap("O1", "O2"), invalid("E"), overlap("E", "O1")]
      )
    );

    expect(countByKind(views)).toEqual({ ready: 7, review: 2, error: 1 });
  });

  it("is zero for no farms", () => {
    expect(countByKind([])).toEqual({ ready: 0, review: 0, error: 0 });
  });
});

describe("countByTab", () => {
  it("counts each tab like its card", () => {
    const ids = ["R1", "R2", "O", "E", "B"];
    const views = farmValidationViews(
      ids.map((id) => makeFarm({ id })),
      results(
        {
          R1: "VALID",
          R2: "VALID_MANUALLY",
          O: "NOT_VALID",
          E: "NOT_VALID",
          B: "NOT_VALID",
        },
        [overlap("O", "B"), invalid("E"), invalid("B")]
      )
    );

    const counts = countByTab(views);

    expect(counts).toEqual({ ready: 2, overlap: 2, error: 2 });
    expect(counts).toEqual({
      ready: views.filter((view) => countsInKpi(view, "ready")).length,
      overlap: views.filter((view) => countsInKpi(view, "overlap")).length,
      error: views.filter((view) => countsInKpi(view, "error")).length,
    });
  });
});
