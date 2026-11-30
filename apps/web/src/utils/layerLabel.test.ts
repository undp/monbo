import { describe, expect, it } from "vitest";
import { layerLabel, shortResolution } from "./layerLabel";

describe("layerLabel", () => {
  it("shows the name with the alias", () => {
    expect(layerLabel({ id: 1, name: "Global Forest Watch", alias: "GFW" })).toBe(
      "Global Forest Watch (GFW)"
    );
  });

  it("doesn't repeat an alias equal to the name", () => {
    expect(layerLabel({ id: 1, name: "TMF", alias: "TMF" })).toBe("TMF");
  });

  it("falls back to the alias, then to the id", () => {
    expect(layerLabel({ id: 1, name: null, alias: "GFW" })).toBe("GFW");
    expect(layerLabel({ id: 7, name: "  ", alias: null })).toBe("7");
  });

  it("prefers the alias in the short style", () => {
    expect(
      layerLabel({ id: 1, name: "Global Forest Watch", alias: " GFW " }, "short")
    ).toBe("GFW");
    expect(layerLabel({ id: 1, name: "Global Forest Watch", alias: "" }, "short")).toBe(
      "Global Forest Watch"
    );
    expect(layerLabel({ id: 3, name: null, alias: null }, "short")).toBe("3");
  });
});

describe("shortResolution", () => {
  it("shortens a pixel size to its numbers and unit", () => {
    expect(
      shortResolution("30 x 30 metros (correspondiente a la resolución de Landsat)")
    ).toBe("30 × 30 m");
    expect(shortResolution("10×10 m")).toBe("10 × 10 m");
    expect(shortResolution("1 x 1 km")).toBe("1 × 1 km");
    expect(shortResolution("0,5 x 0,5 kilómetros")).toBe("0,5 × 0,5 km");
  });

  it("keeps a short text without the pattern", () => {
    expect(shortResolution("Variable")).toBe("Variable");
  });

  it("cuts a long text without the pattern to 24 characters", () => {
    const cut = shortResolution("Resolución variable según la fuente de datos usada");
    expect(cut).toHaveLength(24);
    expect(cut.endsWith("…")).toBe(true);
  });
});
