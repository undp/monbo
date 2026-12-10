import { describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
import {
  EXCEL_MANDATORY_HEADERS,
  getHeaderKey,
  TEMPLATE_COLUMNS,
} from "@/utils/excel";
import { FIELD_COLUMNS, templateColumnsOf } from "./uploadFields";

const fields = defaultFields as UploadField[];

describe("the API's default upload fields", () => {
  it("expand to the template's columns, in order", () => {
    expect(templateColumnsOf(fields)).toEqual([...TEMPLATE_COLUMNS]);
  });

  it("require the columns the Excel reader requires", () => {
    const required = templateColumnsOf(fields.filter((field) => field.required));

    expect(new Set(required)).toEqual(new Set(EXCEL_MANDATORY_HEADERS));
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
    };

    expect(templateColumnsOf([custom, fields[0]])).toEqual(["id"]);
  });
});
