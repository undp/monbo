import { describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
import {
  EXCEL_MANDATORY_HEADERS,
  getHeaderKey,
  TEMPLATE_COLUMNS,
} from "@/utils/excel";
import {
  DEFAULT_EUDR_FIELD_IDS,
  eudrFieldIds,
  FIELD_COLUMNS,
  pairedMissingColumns,
  templateColumnsOf,
} from "./uploadFields";

const fields = defaultFields as UploadField[];

describe("the API's default upload fields", () => {
  it("expand to the template's columns, in order", () => {
    expect(templateColumnsOf(fields)).toEqual([...TEMPLATE_COLUMNS]);
  });

  it("require the columns the Excel reader requires", () => {
    const required = templateColumnsOf(fields.filter((field) => field.required));

    expect(new Set(required)).toEqual(new Set(EXCEL_MANDATORY_HEADERS));
  });

  it("mark the fields the web falls back to for the EUDR", () => {
    expect(eudrFieldIds(fields)).toEqual(DEFAULT_EUDR_FIELD_IDS);
    expect(eudrFieldIds(null)).toBe(DEFAULT_EUDR_FIELD_IDS);
  });

  it("have labels that the template's header matching maps back to their column", () => {
    const single = fields.filter(
      (field) => field.kind !== "custom" && FIELD_COLUMNS[field.id].length === 1
    );
    expect(single.length).toBeGreaterThan(0);

    for (const field of single) {
      if (field.kind === "custom") continue;
      for (const label of Object.values(field.label)) {
        expect(getHeaderKey(label)).toBe(FIELD_COLUMNS[field.id][0]);
      }
    }
  });
});

describe("eudrFieldIds", () => {
  it("follows the country's flags", () => {
    const flagged = fields.map((field) =>
      field.id === "region"
        ? { ...field, eudr: true }
        : field.id === "cropType"
          ? { ...field, eudr: false }
          : field
    ) as UploadField[];

    const ids = eudrFieldIds(flagged);

    expect(ids.has("region")).toBe(true);
    expect(ids.has("cropType")).toBe(false);
  });
});

describe("templateColumnsOf", () => {
  it("skips a custom field", () => {
    const custom: UploadField = {
      kind: "custom",
      id: "custom-1",
      label: { es: "Lote", en: "Lot" },
      example: null,
      type: "text",
      enabled: true,
      required: false,
      inReport: true,
      eudr: false,
    };

    expect(templateColumnsOf([custom, fields[0]])).toEqual(["id"]);
  });
});

describe("pairedMissingColumns", () => {
  it("asks for the unit of a quantity", () => {
    expect(pairedMissingColumns({ productionQuantity: 12 })).toEqual([
      "productionQuantityUnit",
    ]);
    expect(
      pairedMissingColumns({ productionQuantity: "12", productionQuantityUnit: "  " })
    ).toEqual(["productionQuantityUnit"]);
  });

  it("accepts a unit without a quantity", () => {
    expect(pairedMissingColumns({ productionQuantityUnit: "kg" })).toEqual([]);
  });

  it("asks for the start date of an end date", () => {
    expect(pairedMissingColumns({ productionDateEnd: "2025-02-01" })).toEqual([
      "productionDate",
    ]);
  });

  it("asks for nothing when both sides are present or blank", () => {
    expect(pairedMissingColumns({})).toEqual([]);
    expect(
      pairedMissingColumns({ productionQuantity: null, productionDateEnd: "" })
    ).toEqual([]);
    expect(
      pairedMissingColumns({
        productionQuantity: 0,
        productionQuantityUnit: "kg",
        productionDate: "2025-01-01",
        productionDateEnd: "2025-02-01",
      })
    ).toEqual([]);
  });
});
