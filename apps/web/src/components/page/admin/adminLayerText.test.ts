import { describe, expect, it } from "vitest";
import { makeAdminCategory, makeAdminLayer } from "@/test/factories";
import { adminLayerText, layerCategoryFor, rasterGuideKey } from "./adminLayerText";

const frontier = makeAdminCategory({
  id: "frontier",
  name: { es: "Frontera agrícola", en: "Agricultural frontier" },
  polarity: "required",
});
const deforestation = makeAdminCategory({ id: "deforestation", polarity: "avoid" });
const categories = { categories: [deforestation, frontier], readable: true, errors: [] };

describe("rasterGuideKey", () => {
  it("names the guide of each polarity", () => {
    expect(rasterGuideKey("avoid")).toBe("admin:raster:guide:avoid");
    expect(rasterGuideKey("required")).toBe("admin:raster:guide:required");
  });
});

describe("layerCategoryFor", () => {
  it("has no category when the list failed to load or lacks the id", () => {
    expect(layerCategoryFor(null, "frontier", "en")).toBeNull();
    expect(layerCategoryFor(categories, "wetlands", "en")).toBeNull();
  });

  it("gives the localized name and the polarity of the layer's category", () => {
    expect(layerCategoryFor(categories, "frontier", "en")).toEqual({
      name: "Agricultural frontier",
      polarity: "required",
    });
    expect(layerCategoryFor(categories, "frontier", "es")).toEqual({
      name: "Frontera agrícola",
      polarity: "required",
    });
    expect(layerCategoryFor(categories, "deforestation", "en")?.polarity).toBe("avoid");
  });
});

describe("adminLayerText", () => {
  const dated = { period_start: "2021-01-01", period_end: "2023-12-31" };
  const attributes = (alias: string | null) => ({
    en: { name: "Global forest", alias, coverage: null, source: null, resolution: null, updateFrequency: null },
    es: null,
  });

  it("composes the alias with the coverage years", () => {
    expect(adminLayerText(makeAdminLayer({ ...dated, attributes: attributes("GFW") }), "alias", "en")).toBe(
      "GFW 2021–2023"
    );
  });

  it("leaves the alias as is without dates", () => {
    expect(adminLayerText(makeAdminLayer({ attributes: attributes("GFW") }), "alias", "en")).toBe("GFW");
  });

  it("never composes the name", () => {
    expect(adminLayerText(makeAdminLayer({ ...dated, attributes: attributes("GFW") }), "name", "en")).toBe(
      "Global forest"
    );
  });

  it("falls back to the other language, then to the id", () => {
    expect(adminLayerText(makeAdminLayer({ ...dated, attributes: attributes("GFW") }), "alias", "es")).toBe(
      "GFW 2021–2023"
    );
    expect(
      adminLayerText(makeAdminLayer({ id: 9, attributes: { en: null, es: null } }), "alias", "en")
    ).toBe("#9");
  });
});
