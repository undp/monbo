import { describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import {
  EXCEL_MANDATORY_HEADERS,
  getHeaderKey,
  TEMPLATE_COLUMNS,
} from "@/utils/excel";
import {
  DEFAULT_EUDR_FIELD_IDS,
  eudrGaps,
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

describe("eudrGaps", () => {
  const change =
    (id: string, patch: Record<string, unknown>) => (field: UploadField) =>
      field.id === id ? ({ ...field, ...patch } as UploadField) : field;
  const optional = fields
    .map(change("productionDate", { required: false }))
    .map(change("production", { required: false }));
  const full: FarmRow = {
    id: "F",
    producerName: "Ana",
    cropType: "Cacao",
    productionDate: "01/01/2024",
    productionQuantity: 5,
    productionQuantityUnit: "kg",
    geometryType: "Polygon",
    farmCoordinates: "POINT (0 0)",
    documents: [],
  };
  const custom = (patch: Record<string, unknown> = {}) =>
    ({
      kind: "custom",
      id: "rfa",
      type: "text",
      label: { es: "RFA", en: "RFA" },
      example: null,
      enabled: true,
      required: false,
      eudr: true,
      inReport: true,
      ...patch,
    }) as UploadField;

  it("counts each farm once and each field apart", () => {
    const rows: FarmRow[] = [
      { ...full, productionQuantity: undefined },
      { ...full, productionQuantity: undefined, productionDate: undefined },
      full,
    ];
    const { farms, gaps } = eudrGaps(rows, optional);

    expect(farms).toBe(2);
    expect(gaps.map(({ field, farms: n }) => [field.id, n])).toEqual([
      ["productionDate", 1],
      ["production", 2],
    ]);
  });

  it("counts a farm that lacks both once and lists every farm with a gap", () => {
    const rows: FarmRow[] = [
      { ...full, productionQuantity: undefined },
      { ...full, productionDate: undefined },
      { ...full, productionDate: " ", productionQuantity: undefined },
    ];
    expect(eudrGaps(rows, optional).farms).toBe(3);
  });

  it("a quantity without its unit lacks production", () => {
    const { gaps } = eudrGaps([{ ...full, productionQuantityUnit: undefined }], optional);

    expect(gaps.map(({ field, farms }) => [field.id, farms])).toEqual([["production", 1]]);
  });

  it("reads a custom field from attributes", () => {
    const list = [...optional, custom()];
    const rows: FarmRow[] = [
      full,
      { ...full, attributes: { rfa: "" } },
      { ...full, attributes: { rfa: "Sí" } },
    ];
    const { farms, gaps } = eudrGaps(rows, list);

    expect(farms).toBe(2);
    expect(gaps.map(({ field, farms: n }) => [field.id, n])).toEqual([["rfa", 2]]);
  });

  it("ignores fields not marked or disabled", () => {
    const list = optional.map(change("cropType", { eudr: false }));
    expect(eudrGaps([{ ...full, cropType: undefined }], list).farms).toBe(0);
  });

  it("never checks core fields", () => {
    expect(eudrGaps([{ ...full, producerName: "" }], optional)).toEqual({
      farms: 0,
      gaps: [],
    });
  });

  it("without fields, nothing", () => {
    expect(eudrGaps([{ ...full, cropType: undefined }], null)).toEqual({
      farms: 0,
      gaps: [],
    });
  });
});
