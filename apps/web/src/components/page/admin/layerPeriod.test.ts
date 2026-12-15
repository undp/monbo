import { describe, expect, it } from "vitest";
import { makeAdminCategory, makeAdminLayer } from "@/test/factories";
import { layerPeriod } from "./layerPeriod";

const categories = {
  categories: [
    makeAdminCategory(),
    makeAdminCategory({ id: "protected_areas", temporal: false }),
  ],
  readable: true,
  errors: [],
};

describe("layerPeriod", () => {
  it("gives the coverage period of a layer that has dates, as the public app does", () => {
    expect(
      layerPeriod(
        makeAdminLayer({ period_start: "2021-01-01", period_end: "2023-12-31" }),
        categories
      )
    ).toEqual({ kind: "range", start: "2021", end: "2023" });
  });

  it("is unreported for a layer with years and no dates", () => {
    expect(layerPeriod(makeAdminLayer(), categories)).toEqual({ kind: "unreported" });
  });

  it("is current for a layer without years or dates in a category that is not temporal", () => {
    expect(
      layerPeriod(
        makeAdminLayer({ category_id: "protected_areas", baseline: null, compared_against: null }),
        categories
      )
    ).toEqual({ kind: "current" });
  });

  it.each([
    ["a temporal layer without its years", { baseline: null, compared_against: null }],
    [
      "a layer whose category doesn't exist",
      { category_id: "wetlands", baseline: null, compared_against: null },
    ],
    [
      "a layer whose category is broken",
      {
        category_id: "protected_areas",
        category_issue: "invalid_category" as const,
        baseline: null,
        compared_against: null,
      },
    ],
  ])("is none for %s, never current", (_, overrides) => {
    expect(layerPeriod(makeAdminLayer(overrides), categories)).toEqual({ kind: "none" });
  });

  it("is none without a year while the categories haven't loaded", () => {
    expect(
      layerPeriod(makeAdminLayer({ baseline: null, compared_against: null }), null)
    ).toEqual({ kind: "none" });
  });
});
