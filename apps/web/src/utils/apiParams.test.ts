import { describe, expect, it } from "vitest";
import { apiParamsOptions } from "./apiParams";

describe("apiParamsOptions", () => {
  it("puts the params in replace", () => {
    expect(apiParamsOptions({ field: "area", max: 5 })).toEqual({
      replace: { field: "area", max: 5 },
    });
  });

  it("renames the keys it is told to", () => {
    expect(apiParamsOptions({ lng: 1, lat: 2, id: "a" }, { lng: "longitude" })).toEqual({
      replace: { longitude: 1, lat: 2, id: "a" },
    });
  });

  it("passes count on as a number", () => {
    expect(apiParamsOptions({ count: "3" })).toEqual({
      replace: { count: "3" },
      count: 3,
    });
  });

  it("has no count key without a count param", () => {
    expect("count" in apiParamsOptions({ field: "a" })).toBe(false);
  });

  it("keeps a param named like an i18next option inside replace", () => {
    const options = apiParamsOptions({ lng: -200, defaultValue: "x" });
    expect(Object.keys(options)).toEqual(["replace"]);
    expect(options.replace).toEqual({ lng: -200, defaultValue: "x" });
  });
});
