import { describe, expect, it } from "vitest";
import type { UploadField } from "@/interfaces/UploadField";
import { makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import geoReservedNames from "@/test/fixtures/geoReservedNames.json";
import { defaultUploadFields } from "@/test/uploadFields";
import {
  geoAttributeAcceptedNames,
  geoAttributeColumns,
  geoAttributeMappings,
  geoColumnName,
} from "./geoAttributes";

const CERT_RFA = makeCustomField({ id: "cert_rfa" });

const withField = (id: string, patch: Record<string, unknown>): UploadField[] =>
  defaultUploadFields.map((field) =>
    field.id === id ? ({ ...field, ...patch } as UploadField) : field
  );

const byColumn = (fields: UploadField[] | null) =>
  Object.fromEntries(geoAttributeColumns(fields).map((column) => [column.column, column]));

describe("geoAttributeColumns", () => {
  it("reads the core data as before, with the default fields and without them", () => {
    const expected = {
      producerName: true,
      productionDate: true,
      productionDateEnd: false,
      productionQuantity: true,
      productionQuantityUnit: true,
      cropType: true,
      area: false,
      region: false,
      association: false,
      documentName1: false,
      documentUrl1: false,
      documentName2: false,
      documentUrl2: false,
      documentName3: false,
      documentUrl3: false,
    };

    [defaultUploadFields, null].forEach((fields) => {
      const columns = geoAttributeColumns(fields);
      expect(Object.fromEntries(columns.map((c) => [c.column, c.required]))).toEqual(
        expected
      );
      columns
        .filter(({ column }) => column in expected && !column.startsWith("document"))
        .forEach(({ column, names }) =>
          expect(names).toEqual(geoAttributeAcceptedNames(column as "producerName"))
        );
    });
    expect(byColumn(null).producerName.names).toEqual([
      "producername",
      "productor",
      "nombre productor",
      "producer name",
    ]);
  });

  it("reads the documents from the six document names, by Shapefile names too", () => {
    const columns = byColumn(null);

    expect(columns.documentUrl2.names).toEqual([
      "documenturl2",
      "doc2_url",
      "enlace documento 2",
      "document link 2",
    ]);
    expect(columns.documentName3.shapefile).toBe("DOC3_NOM");
  });

  it("requires what the country requires: a builtin or a custom field, never the documents", () => {
    const fields = withField("region", { required: true });
    const documents = withField("documents", { required: true });

    expect(byColumn(fields).region.required).toBe(true);
    expect(byColumn(fields).association.required).toBe(false);
    expect(byColumn(documents).documentUrl1.required).toBe(false);
    expect(byColumn([...fields, { ...CERT_RFA, required: true }])["attr:cert_rfa"].required).toBe(
      true
    );
  });

  it("reads an enabled custom field by its key and labels, and its Shapefile name", () => {
    const column = byColumn([...defaultUploadFields, CERT_RFA])["attr:cert_rfa"];

    expect(column.names).toEqual(["cert_rfa", "certificación rfa", "rfa certification"]);
    expect(column.geoFile).toBe("cert_rfa");
    expect(column.shapefile).toBe("CERT_RFA");
  });

  it("leaves out disabled custom fields and disabled builtins", () => {
    const fields = [
      ...withField("region", { enabled: false }),
      { ...CERT_RFA, enabled: false },
    ];

    const columns = byColumn(fields);

    expect(columns).not.toHaveProperty("region");
    expect(columns).not.toHaveProperty("attr:cert_rfa");
    expect(columns).toHaveProperty("association");
    expect(byColumn(withField("documents", { enabled: false }))).toHaveProperty(
      "documentUrl1"
    );
  });

  it("requires each production column as its field does", () => {
    const optional = byColumn(
      defaultUploadFields.map((field) =>
        ["productionDate", "production", "cropType"].includes(field.id)
          ? ({ ...field, required: false } as UploadField)
          : field
      )
    );

    for (const key of [
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ]) {
      expect(optional[key].required, key).toBe(false);
    }
    const required = byColumn(defaultUploadFields);
    expect(required.productionQuantity.required).toBe(true);
    expect(required.productionQuantityUnit.required).toBe(true);
  });

  it("leaves out the columns of a disabled production field", () => {
    const columns = byColumn(
      defaultUploadFields.map((field) =>
        ["productionDate", "production", "cropType"].includes(field.id)
          ? ({ ...field, enabled: false, required: false } as UploadField)
          : field
      )
    );

    for (const key of [
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ]) {
      expect(columns).not.toHaveProperty(key);
    }
    expect(columns).toHaveProperty("producerName");
  });

  it("falls back to the default mandatory data without the fields", () => {
    const columns = byColumn(null);

    for (const key of ["productionDate", "productionQuantity", "cropType"]) {
      expect(columns[key].required, key).toBe(true);
    }
    expect(columns.productionDateEnd.required).toBe(false);
  });

  it("also reads region and association by their current labels", () => {
    const fields = withField("association", { label: { es: "Cooperativa", en: "Guild" } });

    expect(byColumn(fields).association.names).toEqual(
      expect.arrayContaining(["asociacion", "cooperativa", "guild"])
    );
  });

  it("never gives a custom field a fixed name, even a disabled builtin's", () => {
    const fields = [
      ...withField("region", { enabled: false }),
      makeCustomField({
        id: "cultivo",
        label: { es: "Producer name", en: "Región" },
      }),
    ];

    const column = byColumn(fields)["attr:cultivo"];

    expect(column.names).toEqual([]);
    expect(byColumn(fields).cropType.names).toContain("cultivo");
    expect(byColumn(fields).producerName.names).toContain("producer name");
  });

  it("keeps the free names of a custom field whose key is taken", () => {
    const fields = [
      ...defaultUploadFields,
      makeCustomField({ id: "cantidad", label: { es: "Cantidad extra", en: "Extra" } }),
    ];

    expect(byColumn(fields)["attr:cantidad"].names).toEqual(["cantidad extra", "extra"]);
  });
});

describe("the EUDR marks of the geo columns", () => {
  const marks = (fields: UploadField[] | null) =>
    Object.fromEntries(geoAttributeColumns(fields).map((c) => [c.column, c.eudr]));
  const MARKED = [
    "producerName",
    "productionDate",
    "productionQuantity",
    "productionQuantityUnit",
    "cropType",
  ];

  it.each([
    ["the default fields", defaultUploadFields],
    ["no fields", null],
  ])("marks the EUDR columns as the country does, with %s", (_, fields) => {
    Object.entries(marks(fields)).forEach(([column, eudr]) =>
      expect([column, eudr]).toEqual([column, MARKED.includes(column)])
    );
  });

  it("marks a column the country marks, and a custom field by its flag", () => {
    const fields = [...withField("region", { eudr: true }), makeCustomField({ id: "cert_rfa", eudr: true })];
    expect(marks(fields).region).toBe(true);
    expect(marks(fields).association).toBe(false);
    expect(marks(fields)["attr:cert_rfa"]).toBe(true);
    expect(marks([...defaultUploadFields, CERT_RFA])["attr:cert_rfa"]).toBe(false);
  });
});

describe("geoColumnName", () => {
  it("names a column in the page language", async () => {
    const { t } = await createTestI18n("en");
    const fields = [
      ...withField("association", { label: { es: "Cooperativa", en: "Guild" } }),
      CERT_RFA,
    ];

    expect(geoColumnName("producerName", fields, t, "en")).toBe("Producer name");
    expect(geoColumnName("association", fields, t, "en")).toBe("Guild");
    expect(geoColumnName("attr:cert_rfa", fields, t, "en")).toBe("RFA certification");
    expect(geoColumnName("attr:cert_rfa", fields, t, "es")).toBe("Certificación RFA");
    expect(geoColumnName("documentUrl1", fields, t, "en")).toBe("Documents (up to 3)");
    expect(geoColumnName("region", null, t, "en")).toBe("Region");
  });
});

describe("the names the geo file import reads", () => {
  // The field admin (API) refuses labels and keys equal to these names.
  it("match the names the API reserves", () => {
    const names = Object.fromEntries(
      Object.entries(geoAttributeMappings).map(([column, mapping]) => [
        column,
        [mapping.geoFile, mapping.shapefile, ...mapping.aliases],
      ])
    );
    expect(names).toEqual(geoReservedNames.geoAttributes);
  });
});
