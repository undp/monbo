import { describe, expect, it } from "vitest";
import { makeFarm } from "@/test/factories";
import type {
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { analysisExclusions } from "./analysisExclusions";

const overlap = (a: string, b: string): InconsistentPolygonData => ({
  type: "overlap",
  farmIds: [a, b],
  data: {
    area: 1200,
    center: { lat: 0, lng: 0 },
    parts: [],
    percentage: 0.4,
    criticality: "MEDIUM",
  },
});

const invalid: InconsistentPolygonData = {
  type: "invalid_geometry",
  farmIds: ["F02"],
  data: { reason: "Self-intersection" },
};
const empty: InconsistentPolygonData = {
  type: "empty_polygon",
  farmIds: ["F02"],
  data: null,
};
const holes: InconsistentPolygonData = {
  type: "polygon_with_holes",
  farmIds: ["F02"],
  data: { holes: 1 },
};
const pointOverLimit: InconsistentPolygonData = {
  type: "point_area_over_limit",
  farmIds: ["F02"],
  data: { areaHectares: 5.5, maxAreaHectares: 4 },
};

const farms = ["F01", "F02", "F03", "F04"].map((id) => makeFarm({ id }));

const results = (
  statuses: Record<string, "VALID" | "VALID_MANUALLY" | "NOT_VALID">,
  inconsistencies: InconsistentPolygonData[]
): ValidateFarmsResponse => ({
  farmResults: Object.entries(statuses).map(([farmId, status]) => ({ farmId, status })),
  inconsistencies,
  countryAlerts: [],
});

describe("analysisExclusions", () => {
  it("leaves nothing out without validation results", () => {
    expect(analysisExclusions(farms, null, "valid")).toEqual([]);
    expect(analysisExclusions(farms, null, "all")).toEqual([]);
  });

  it.each([invalid, empty, holes, pointOverLimit])(
    "always leaves out a farm with a $type geometry error",
    (inconsistency) => {
      const validation = results(
        { F01: "VALID", F02: "NOT_VALID", F03: "VALID", F04: "VALID" },
        [inconsistency]
      );
      const expected = [{ farmId: "F02", reason: { kind: "geometry", inconsistency } }];

      expect(analysisExclusions(farms, validation, "valid")).toEqual(expected);
      expect(analysisExclusions(farms, validation, "all")).toEqual(expected);
    }
  );

  it("leaves out an overlapping farm only with the valid subset", () => {
    const validation = results(
      { F01: "VALID", F02: "VALID", F03: "NOT_VALID", F04: "NOT_VALID" },
      [overlap("F03", "F04")]
    );

    expect(analysisExclusions(farms, validation, "valid")).toEqual([
      { farmId: "F03", reason: { kind: "overlap" } },
      { farmId: "F04", reason: { kind: "overlap" } },
    ]);
    expect(analysisExclusions(farms, validation, "all")).toEqual([]);
  });

  it("never leaves out a farm validated manually", () => {
    const validation = results(
      { F01: "VALID", F02: "VALID", F03: "VALID_MANUALLY", F04: "NOT_VALID" },
      [overlap("F03", "F04")]
    );

    expect(analysisExclusions(farms, validation, "valid")).toEqual([
      { farmId: "F04", reason: { kind: "overlap" } },
    ]);
  });

  it("leaves a farm with a geometry error and an overlap out once, for its geometry", () => {
    const validation = results(
      { F01: "VALID", F02: "NOT_VALID", F03: "NOT_VALID", F04: "VALID" },
      [invalid, overlap("F02", "F03")]
    );

    expect(analysisExclusions(farms, validation, "valid")).toEqual([
      { farmId: "F02", reason: { kind: "geometry", inconsistency: invalid } },
      { farmId: "F03", reason: { kind: "overlap" } },
    ]);
  });

  it("keeps the upload order", () => {
    const validation = results(
      { F01: "NOT_VALID", F02: "NOT_VALID", F03: "VALID", F04: "NOT_VALID" },
      [{ ...invalid, farmIds: ["F04"] }, overlap("F01", "F02")]
    );

    expect(analysisExclusions(farms, validation, "valid").map(({ farmId }) => farmId)).toEqual([
      "F01",
      "F02",
      "F04",
    ]);
  });
});
