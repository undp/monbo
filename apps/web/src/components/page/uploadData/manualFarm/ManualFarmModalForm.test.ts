import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { FarmRow } from "@/interfaces/FarmRow";
import { createTestI18n } from "@/test/i18n";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import {
  emptyValues,
  missingFields,
  rowToValues,
  unitChoiceOf,
  validateManualFarm,
} from "./ManualFarmModalForm";

describe.each(TIME_ZONES)("a manual farm's production dates in %s", (zone) => {
  inTimeZone(zone);

  const validate = async (dates: {
    productionDate: string;
    productionDateEnd?: string;
  }) => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    return validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
        ...dates,
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language: "es",
    });
  };

  it("is the day picked in the date input, with no end", async () => {
    const { row, fieldErrors } = await validate({
      productionDate: "2025-01-15",
    });

    expect(fieldErrors).toEqual({});
    expect(row!.productionDate).toBe("2025-01-15");
    expect(row!.productionDateEnd).toBeNull();
  });

  it("keeps both days of a range", async () => {
    const { row } = await validate({
      productionDate: "2024-01-01",
      productionDateEnd: "2024-06-30",
    });

    expect(row!.productionDate).toBe("2024-01-01");
    expect(row!.productionDateEnd).toBe("2024-06-30");
  });

  it("marks an end before the start and makes no row", async () => {
    const { row, fieldErrors } = await validate({
      productionDate: "2024-06-30",
      productionDateEnd: "2024-01-01",
    });

    expect(fieldErrors.productionDateEnd).toBe("beforeStart");
    expect(row).toBeNull();
  });

  it("loads a row's days into the form, and an ISO instant as its local day", () => {
    const base = { documents: [] } as unknown as FarmRow;
    expect(
      rowToValues(
        {
          ...base,
          productionDate: "2025-01-15",
          productionDateEnd: "2025-03-01",
        },
        "es"
      )
    ).toMatchObject({
      productionDate: "2025-01-15",
      productionDateEnd: "2025-03-01",
    });
    expect(
      rowToValues(
        { ...base, productionDate: new Date(2024, 4, 1).toISOString() },
        "es"
      )
    ).toMatchObject({ productionDate: "2024-05-01", productionDateEnd: "" });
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

describe("a manual farm's document links", () => {
  const validate = async (url: string) => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    return validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionDate: "2025-01-15",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
        documents: [{ name: "Certificado", url }],
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language: "es",
    });
  };

  it("keeps an https link", async () => {
    const { row, fieldErrors } = await validate("https://example.org/cert.pdf");

    expect(fieldErrors).toEqual({});
    expect(row!.documents).toEqual([
      { name: "Certificado", url: "https://example.org/cert.pdf" },
    ]);
  });

  it.each(["javascript:alert(1)", "ftp://example.org/cert.pdf", "example.org"])(
    "rejects %s and makes no row",
    async (url) => {
      const { row, fieldErrors } = await validate(url);

      expect(fieldErrors["documentUrl.0"]).toBe("url");
      expect(row).toBeNull();
    }
  );
});
