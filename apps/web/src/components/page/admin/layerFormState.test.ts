import { describe, expect, it } from "vitest";
import { makeAdminCategory, makeAdminLayer } from "@/test/factories";
import {
  categoryValidators,
  toFormValues,
  toLayerInput,
  usableCategories,
  validators,
} from "./layerFormState";

const deforestation = makeAdminCategory();
const protectedAreas = makeAdminCategory({ id: "protected_areas", temporal: false });
const frontier = makeAdminCategory({ id: "frontier", temporal: false, enabled: false });
const categories = [deforestation, protectedAreas, frontier];

describe("layer form category", () => {
  it("starts a new layer without a category", () => {
    expect(toFormValues().category_id).toBe("");
  });

  it("keeps an existing layer's category when saving", () => {
    const layer = makeAdminLayer({ category_id: "protected_areas", baseline: null, compared_against: null });
    expect(toLayerInput(toFormValues(layer), protectedAreas).category_id).toBe(
      "protected_areas"
    );
  });

  it("requires a category the layer can be saved in", () => {
    const { category } = categoryValidators(categories, null);
    expect(category("")).toBe("admin:form:errors:category");
    expect(category("protected_areas")).toBe(true);
    // Disabled, and not the layer's current category
    expect(category("frontier")).toBe("admin:form:errors:categoryInvalid");
    // Doesn't resolve in the country (`unknown_category`)
    expect(category("wetlands")).toBe("admin:form:errors:categoryInvalid");
  });

  it("lets a layer keep its disabled category", () => {
    expect(categoryValidators(categories, "frontier").category("frontier")).toBe(true);
    expect(usableCategories(categories, "frontier").map(({ id }) => id)).toEqual([
      "deforestation",
      "protected_areas",
      "frontier",
    ]);
    expect(usableCategories(categories, null).map(({ id }) => id)).toEqual([
      "deforestation",
      "protected_areas",
    ]);
  });
});

describe("layer form years", () => {
  it("sends the years of a temporal category", () => {
    const input = toLayerInput(toFormValues(makeAdminLayer()), deforestation);
    expect(input.baseline).toBe(2020);
    expect(input.compared_against).toBe(2023);
  });

  it("sends null years for a non-temporal category, whatever was typed", () => {
    // An existing layer moved from deforestation keeps its typed years in the form,
    // but the API refuses years on a non-temporal category.
    const values = { ...toFormValues(makeAdminLayer()), category_id: "protected_areas" };
    const input = toLayerInput(values, protectedAreas);
    expect(input.baseline).toBeNull();
    expect(input.compared_against).toBeNull();
  });

  it("checks the years only for a temporal category", () => {
    const rules = categoryValidators(categories, null);
    const values = { ...toFormValues(), compared_against: "" };
    expect(rules.comparedAgainst("", { ...values, category_id: "deforestation" })).toBe(
      "admin:form:errors:year"
    );
    expect(rules.comparedAgainst("", { ...values, category_id: "protected_areas" })).toBe(
      true
    );
    expect(rules.baseline("2025", { ...values, category_id: "deforestation", compared_against: "2020" })).toBe(
      "admin:form:errors:baselineAfterComparison"
    );
  });
});

describe("layer form pixel size", () => {
  it("starts a new layer at 30 meters", () => {
    expect(toFormValues().pixel_size).toBe("30");
  });

  it("starts an existing layer empty when the index holds no valid pixel size", () => {
    expect(toFormValues(makeAdminLayer({ pixel_size: null })).pixel_size).toBe("");
    expect(toFormValues(makeAdminLayer({ pixel_size: 10 })).pixel_size).toBe("10");
  });
});

describe("layer form coverage and dataset", () => {
  it("keeps a stored period and dataset when saving", () => {
    const layer = makeAdminLayer({
      period_start: "2021-01-01",
      period_end: "2023-12-31",
      dataset_version: "GFC-2023-v1.11",
      dataset_release_date: "2024-04-01",
    });
    const input = toLayerInput(toFormValues(layer), deforestation);
    expect(input.period_start).toBe("2021-01-01");
    expect(input.period_end).toBe("2023-12-31");
    expect(input.dataset_version).toBe("GFC-2023-v1.11");
    expect(input.dataset_release_date).toBe("2024-04-01");
  });

  it("sends null for empty fields instead of omitting them", () => {
    const input = toLayerInput(toFormValues(), deforestation);
    for (const key of [
      "period_start",
      "period_end",
      "dataset_version",
      "dataset_release_date",
    ] as const) {
      expect(input).toHaveProperty(key, null);
    }
    const blank = { ...toFormValues(), dataset_version: "   " };
    expect(toLayerInput(blank, deforestation).dataset_version).toBeNull();
  });

  it("accepts an empty date or a real one, and rejects the rest", () => {
    expect(validators.isoDate("")).toBe(true);
    expect(validators.isoDate("2021-01-01")).toBe(true);
    for (const bad of ["2023-02-30", "1899-12-31", "2101-01-01", "2021-1-1"]) {
      expect(validators.isoDate(bad)).toBe("admin:form:errors:date");
    }
  });

  it("rejects a period end before the start and accepts equal dates", () => {
    const values = { ...toFormValues(), period_start: "2023-06-01" };
    expect(validators.periodEnd("2023-05-31", values)).toBe(
      "admin:form:errors:periodStartAfterEnd"
    );
    expect(validators.periodEnd("2023-06-01", values)).toBe(true);
    expect(validators.periodEnd("", values)).toBe(true);
    expect(validators.periodEnd("2023-02-30", values)).toBe("admin:form:errors:date");
    expect(validators.periodEnd("2023-05-31", toFormValues())).toBe(true);
  });

  it("limits the dataset version to 100 characters", () => {
    expect(validators.datasetVersion("a".repeat(100))).toBe(true);
    expect(validators.datasetVersion("a".repeat(101))).toBe(
      "admin:form:errors:datasetVersionLength"
    );
  });
});

describe("layer form alias", () => {
  it.each(["GFW 2021-2023", "GFW 2023", " IDEAM 2100 "])("refuses a year in %j", (alias) => {
    expect(validators.alias(alias)).toBe("admin:form:errors:aliasYear");
  });

  it.each(["Sentinel-2", "MapBiomas C9", "GFW"])("accepts %j", (alias) => {
    expect(validators.alias(alias)).toBe(true);
  });

  it("asks for a value", () => {
    expect(validators.alias("")).toBe("admin:form:errors:required");
  });
});
