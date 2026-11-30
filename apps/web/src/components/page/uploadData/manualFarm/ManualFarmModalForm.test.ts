import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { createTestI18n } from "@/test/i18n";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import { shortFormatDateByLanguage } from "@/utils/dates";
import {
  emptyValues,
  missingFields,
  unitChoiceOf,
  validateManualFarm,
} from "./ManualFarmModalForm";

describe.each(TIME_ZONES)("a manual farm's production date in %s", (zone) => {
  inTimeZone(zone);

  it("is the day picked in the date input", async () => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    const { row, fieldErrors } = validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionDate: "2025-01-15",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language: "es",
    });

    expect(fieldErrors).toEqual({});
    expect(shortFormatDateByLanguage(row!.productionDate!, "es")).toBe(
      "15-01-2025"
    );
  });
});

describe("missingFields", () => {
  it("lists the five mandatory fields, in order, for an empty form", () => {
    expect(missingFields(emptyValues(), false)).toEqual([
      "producerName",
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ]);
  });

  it("ends with the area for a point", () => {
    expect(missingFields(emptyValues(), true).at(-1)).toBe("area");
    expect(missingFields({ ...emptyValues(), area: "2" }, true)).not.toContain(
      "area"
    );
  });

  it("counts a field of spaces as missing", () => {
    expect(
      missingFields({ ...emptyValues(), producerName: "   " }, false)
    ).toContain("producerName");
  });

  it("leaves out the fields that are filled", () => {
    expect(
      missingFields({ ...emptyValues(), producerName: "Ana", cropType: "Café" }, false)
    ).toEqual(["productionDate", "productionQuantity", "productionQuantityUnit"]);
  });
});

describe("unitChoiceOf", () => {
  it("maps an empty unit to no choice, a listed one to itself and any other to Other", () => {
    expect(unitChoiceOf("")).toBe("");
    expect(unitChoiceOf("kg")).toBe("kg");
    expect(unitChoiceOf("qq")).toBe("qq");
    expect(unitChoiceOf("toneladas")).toBe("other");
  });
});
