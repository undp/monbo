import { describe, expect, it } from "vitest";
import { layerLabel, resolutionText } from "./layerLabel";

const gfw = {
  id: 1,
  name: "Global Forest Watch",
  alias: "GFW",
  periodStart: "2021-01-01",
  periodEnd: "2023-12-31",
};

describe("layerLabel", () => {
  it("shows the name with the alias and its coverage years", () => {
    expect(layerLabel(gfw)).toBe("Global Forest Watch (GFW 2021–2023)");
    expect(layerLabel(gfw, "short")).toBe("GFW 2021–2023");
  });

  it("shows one year when the period falls in a single year", () => {
    const oneYear = { ...gfw, periodStart: "2023-01-01", periodEnd: "2023-12-31" };
    expect(layerLabel(oneYear, "short")).toBe("GFW 2023");
    expect(layerLabel(oneYear)).toBe("Global Forest Watch (GFW 2023)");
  });

  it("is the alias alone when a date is missing", () => {
    expect(layerLabel({ ...gfw, periodEnd: null }, "short")).toBe("GFW");
    expect(layerLabel({ ...gfw, periodStart: null }, "short")).toBe("GFW");
    expect(layerLabel({ ...gfw, periodStart: null, periodEnd: null })).toBe(
      "Global Forest Watch (GFW)"
    );
  });

  it("doesn't repeat an alias equal to the name, but keeps the years", () => {
    const tmf = { ...gfw, name: "TMF", alias: "TMF" };
    expect(layerLabel(tmf)).toBe("TMF 2021–2023");
    expect(layerLabel({ ...tmf, periodStart: null, periodEnd: null })).toBe("TMF");
  });

  it("has no years without an alias", () => {
    expect(layerLabel({ ...gfw, alias: null })).toBe("Global Forest Watch");
    expect(layerLabel({ ...gfw, alias: null }, "short")).toBe("Global Forest Watch");
  });

  it("falls back to the alias, then to the id", () => {
    const bare = { periodStart: null, periodEnd: null };
    expect(layerLabel({ id: 1, name: null, alias: "GFW", ...bare })).toBe("GFW");
    expect(layerLabel({ id: 7, name: "  ", alias: null, ...bare })).toBe("7");
    expect(layerLabel({ id: 3, name: null, alias: null, ...bare }, "short")).toBe("3");
  });

  it("trims the alias in the short style", () => {
    expect(layerLabel({ ...gfw, alias: " GFW " }, "short")).toBe("GFW 2021–2023");
  });
});

describe("resolutionText", () => {
  it("builds the pixel size with the language's decimal separator", () => {
    expect(resolutionText(30, "es")).toBe("30 × 30 m");
    expect(resolutionText(0.5, "es")).toBe("0,5 × 0,5 m");
    expect(resolutionText(0.5, "en")).toBe("0.5 × 0.5 m");
  });

  it("is null for an invalid pixel size", () => {
    expect(resolutionText(0, "es")).toBeNull();
    expect(resolutionText(Number.NaN, "es")).toBeNull();
  });
});
