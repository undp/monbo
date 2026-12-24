import { describe, expect, it } from "vitest";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import { makeFarm } from "@/test/factories";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { configurableFieldRows } from "./farmFieldRows";

const DEFAULT_FIELDS = defaultFields as UploadField[];

const documentName = (number: number) => `Documento ${number}`;

const custom = (overrides: Partial<CustomUploadField> = {}): CustomUploadField => ({
  kind: "custom",
  id: "rfa",
  type: "text",
  label: { es: "Certificación RFA", en: "RFA certification" },
  example: null,
  enabled: true,
  required: false,
  inReport: true,
  eudr: false,
  ...overrides,
});

const disabled = (id: string): UploadField[] =>
  DEFAULT_FIELDS.map((field) => (field.id === id ? { ...field, enabled: false } : field));

/** The default fields with `extra` right after `region`. */
const withField = (extra: UploadField, fields = DEFAULT_FIELDS): UploadField[] =>
  fields.flatMap((field) => (field.id === "region" ? [field, extra] : [field]));

const bare = makeFarm({ region: null, association: null, documents: [], attributes: {} });

const rowsOf = (farm = bare, fields = DEFAULT_FIELDS, language = "es") =>
  configurableFieldRows(farm, fields, language, documentName);

describe("configurableFieldRows", () => {
  it("is empty for a farm without configurable values", () => {
    expect(rowsOf()).toEqual([]);
  });

  it("shows the region with the country's label in the UI language", () => {
    const farm = { ...bare, region: "Alajuela" };

    expect(rowsOf(farm)).toEqual([
      { id: "region", label: "Región", values: [{ text: "Alajuela", href: null }] },
    ]);
    expect(rowsOf(farm, DEFAULT_FIELDS, "en")[0].label).toBe("Region");
  });

  it("gives the association exactly one row, never one per core field", () => {
    expect(rowsOf({ ...bare, association: "Coop Sur" })).toEqual([
      {
        id: "association",
        label: "Asociación",
        values: [{ text: "Coop Sur", href: null }],
      },
    ]);
  });

  it("shows a custom field with a value, in the order of the fields", () => {
    const farm = {
      ...bare,
      region: "Alajuela",
      association: "Coop Sur",
      attributes: { rfa: "RA-123" },
    };

    expect(rowsOf(farm, withField(custom())).map((row) => row.id)).toEqual([
      "region",
      "rfa",
      "association",
    ]);
    expect(rowsOf(farm, withField(custom()))[1]).toEqual({
      id: "rfa",
      label: "Certificación RFA",
      values: [{ text: "RA-123", href: null }],
    });
  });

  it.each<Record<string, string>>([{}, { rfa: "  " }, { rfa: "" }])(
    "skips a custom field without a value (%j)",
    (attributes) => {
      expect(rowsOf({ ...bare, attributes }, withField(custom()))).toEqual([]);
    }
  );

  it("skips a disabled custom field that has a value", () => {
    const farm = { ...bare, attributes: { rfa: "RA-123" } };

    expect(rowsOf(farm, withField(custom({ enabled: false })))).toEqual([]);
  });

  it("skips a disabled builtin field that has a value", () => {
    expect(rowsOf({ ...bare, region: "Alajuela" }, disabled("region"))).toEqual([]);
  });

  it("ignores an attribute that no field names", () => {
    expect(rowsOf({ ...bare, attributes: { lote: "L-9" } })).toEqual([]);
  });

  it("lists every document, naming the unnamed ones and linking only http(s)", () => {
    const farm = {
      ...bare,
      documents: [
        { name: "Doc A", url: "https://example.org/a.pdf" },
        { name: " ", url: "https://example.org/b.pdf" },
        { name: "Doc C", url: "javascript:alert(1)" },
      ],
    };

    expect(rowsOf(farm)).toEqual([
      {
        id: "documents",
        label: "Documentos",
        values: [
          { text: "Doc A", href: "https://example.org/a.pdf" },
          { text: "Documento 2", href: "https://example.org/b.pdf" },
          { text: "Doc C", href: null },
        ],
      },
    ]);
  });

  it("gives the production fields no row, with or without a value", () => {
    expect(rowsOf(makeFarm({ ...bare, association: null }))).toEqual([]);
  });

  it("keeps the documents row although they are a core field", () => {
    const farm = { ...bare, documents: [{ name: "Doc A", url: "https://example.org/a" }] };

    expect(rowsOf(farm).map((row) => row.id)).toEqual(["documents"]);
  });

  it("formats a custom value by its type", () => {
    const fields = withField(
      custom({ id: "peso", type: "number" }),
      withField(custom({ id: "visita", type: "date" }))
    );
    const farm = { ...bare, attributes: { peso: 1234.5, visita: "2026-03-05" } };

    expect(rowsOf(farm, fields, "en").map((row) => row.values[0].text)).toEqual([
      "1,234.5",
      "5 Mar 2026",
    ]);
  });
});
