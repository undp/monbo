import { describe, expect, it } from "vitest";
import { makeAdminCategory } from "@/test/factories";
import { layerCategoryFor, rasterGuideKey } from "./adminLayerText";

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
