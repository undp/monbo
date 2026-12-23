import { describe, expect, it } from "vitest";
import type { ImportedFeature } from "@/interfaces/Farm";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import type { UploadField } from "@/interfaces/UploadField";
import {
  makeCategory,
  makeCustomField,
  makeFarm,
  makeMap,
  makeMapResults,
  makePolygonFarm,
} from "@/test/factories";
import { defaultUploadFields } from "@/test/uploadFields";
import {
  generateGeoJsonFarmsDataWithLayerAnalysis,
  generateGeoJsonFeature,
} from "./geojson";
import {
  geoFeatureId,
  geoFeaturesToFarmRows,
  geoIssueText,
  isGeoFile,
  UPLOAD_FILE_ACCEPT,
} from "./geoFile";

const POLYGON_WKT = "POLYGON ((-84.023 9.8783, -84.0201 9.879, -84.023 9.8783))";

const feature = (
  properties: ImportedFeature["properties"],
  overrides: Partial<ImportedFeature> = {}
): ImportedFeature => ({
  position: 1,
  properties,
  geometryType: "Polygon",
  farmCoordinates: POLYGON_WKT,
  errors: [],
  ...overrides,
});

const COMPLETE = {
  producerName: "María Muñoz",
  productionDate: "2025-03-15",
  productionQuantity: 1200,
  productionQuantityUnit: "kg",
  cropType: "Café",
};

const toRows = async (
  features: ImportedFeature[],
  {
    language = "es",
    country = "CR",
    useNameAsId = false,
    fields = null,
  }: {
    language?: TestLocale;
    country?: string | null;
    useNameAsId?: boolean;
    fields?: UploadField[] | null;
  } = {}
) => {
  const { t } = await createTestI18n(language);
  const { rows, errorMessages, rowProblems } = geoFeaturesToFarmRows(
    { format: useNameAsId ? "kml" : "geojson", features },
    t,
    language,
    country,
    fields
  );
  return { data: rows, errorMessages, rowProblems };
};

/** A farm exported by Monbo's GeoJSON download, as /farms/import reads it back. */
const exported = (
  farm: Parameters<typeof generateGeoJsonFeature>[0],
  fields: UploadField[] | null = null
) => {
  const { properties, geometry } = generateGeoJsonFeature(farm, fields);
  return feature(properties as ImportedFeature["properties"], {
    geometryType: geometry.type,
  });
};

describe("geoFeaturesToFarmRows", () => {
  it.each(["es", "en"] as const)(
    "uploads a quantity with three decimals again in %s",
    async (language) => {
      const { data, errorMessages, rowProblems } = await toRows(
        [exported(makePolygonFarm({ production: 12.345 }))],
        { language }
      );

      expect(errorMessages).toEqual([]);
      expect(rowProblems).toEqual([
        { errors: [], missing: [], otherCountry: null },
      ]);
      expect(data[0].productionQuantity).toBe(12.345);
    }
  );

  it("uploads a GeoJSON exported by Monbo again with no edits", async () => {
    const farm = makePolygonFarm({
      id: "F07",
      producer: "Luis Mora",
      production: 1250.5,
      region: "Alajuela",
      association: "Coopetarrazú",
      productionPeriod: { start: "2024-11-25", end: "2024-11-25" },
    });

    const { data, errorMessages } = await toRows([exported(farm)]);

    expect(errorMessages).toEqual([]);
    expect(data).toEqual([
      {
        id: "F07",
        producerName: "Luis Mora",
        productionDate: "2024-11-25",
        productionDateEnd: null,
        // Sent as a number: in Spanish, /farms/parse would read "1250.5" as 12505.
        productionQuantity: 1250.5,
        productionQuantityUnit: "kg",
        cropType: "Café",
        // The export writes the farm's hectares.
        area: 67074.88 / 10000,
        region: "Alajuela",
        association: "Coopetarrazú",
        documents: [],
        coordinatesFormat: "WKT",
        geometryType: "Polygon",
        farmCoordinates: POLYGON_WKT,
      },
    ]);
  });

  it("reads back the custom fields a GeoJSON exported with the country's fields carries", async () => {
    const fields: UploadField[] = [
      ...defaultUploadFields,
      makeCustomField({ id: "cert_rfa", required: true }),
      makeCustomField({
        id: "arboles",
        type: "number",
        label: { es: "Árboles", en: "Trees" },
      }),
      makeCustomField({
        id: "certdate",
        type: "date",
        label: { es: "Fecha certificación", en: "Certification date" },
      }),
    ];
    const farm = makePolygonFarm({
      id: "F07",
      attributes: { cert_rfa: "RFA-123", arboles: 1250.5, certdate: "2024-05-02" },
    });
    // The export writes an optional field the farm doesn't have as "".
    const without = makePolygonFarm({
      id: "F08",
      attributes: { cert_rfa: "RFA-9" },
    });

    const { data, errorMessages } = await toRows(
      [exported(farm, fields), exported(without, fields)],
      { fields }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].attributes).toEqual({
      cert_rfa: "RFA-123",
      arboles: 1250.5,
      certdate: "2024-05-02",
    });
    expect(data[1].attributes).toEqual({ cert_rfa: "RFA-9" });
  });

  it("reads the field's value, not the results comment, from a Spanish analysis GeoJSON", async () => {
    // The key the field admin makes for «Justificaciones».
    const fields: UploadField[] = [
      ...defaultUploadFields,
      makeCustomField({
        id: "justificac",
        label: { es: "Justificaciones", en: "Justifications" },
      }),
    ];
    const farm = makePolygonFarm({
      id: "F07",
      attributes: { justificac: "Lote norte" },
    });
    const { t } = await createTestI18n("es");
    const [analysed] = generateGeoJsonFarmsDataWithLayerAnalysis(
      [farm],
      [makeMapResults(1, { F07: 0.5 })],
      [makeMap({ id: 1, alias: "GFW" })],
      [makeCategory({ thresholdPercentage: 1 })],
      t,
      "es",
      fields,
      { F07: "Acta reservada" }
    ).features;
    expect(analysed.properties).toMatchObject({ Justificación: "Acta reservada" });

    const { data, errorMessages } = await toRows(
      [
        feature(analysed.properties as ImportedFeature["properties"], {
          geometryType: analysed.geometry.type,
        }),
      ],
      { fields }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].attributes).toEqual({ justificac: "Lote norte" });
  });

  it.each(["0", 0])("reads an Area of %j, as old exports wrote it, as missing", async (Area) => {
    const { data } = await toRows([
      feature({ ...COMPLETE, Area } as ImportedFeature["properties"]),
    ]);
    expect(data[0].area).toBeNull();
  });

  it("rejects a Monbo export from another country, like the template's column", async () => {
    const { errorMessages } = await toRows([exported(makeFarm({ country: "CO" }))], {
      country: "CR",
    });

    expect(errorMessages).toEqual([
      "Este archivo tiene parcelas en Colombia. Monbo analiza un país a la vez: sube solo las parcelas de Costa Rica, o elige otro país.",
    ]);
  });

  it("reads Shapefile names, ignoring case and spaces", async () => {
    const { data, errorMessages } = await toRows([
      feature({
        ID: 7,
        PRODUCTOR: " Ana Rojas ",
        FECHA_PROD: "2025-05-20",
        CANTIDAD: 300,
        unidad: "kg",
        Cultivo: "Cacao",
        AREA_HA: 2.5,
        REGION: "Cartago",
        ASOCIACION: "",
        PAIS: "cr",
      }),
    ]);

    expect(errorMessages).toEqual([]);
    expect(data[0]).toMatchObject({
      id: "7",
      producerName: "Ana Rojas",
      productionDate: "2025-05-20",
      productionQuantity: 300,
      productionQuantityUnit: "kg",
      cropType: "Cacao",
      area: 2.5,
      region: "Cartago",
      association: null,
    });
    expect(data[0]).not.toHaveProperty("country");
  });

  it("reads the template's Spanish and English headers too", async () => {
    const { data } = await toRows([
      feature({
        "Nombre productor": "Ana",
        "production date": "2025-05-20",
        "Cantidad producción": "1.234,5",
        "Production measurement unit": "kg",
        "Tipo de cultivo": "Cacao",
      }),
    ]);

    // Not a machine number: /farms/parse reads it in the user's locale.
    expect(data[0]).toMatchObject({
      producerName: "Ana",
      productionDate: "2025-05-20",
      productionQuantity: "1.234,5",
      productionQuantityUnit: "kg",
      cropType: "Cacao",
    });
  });

  it("takes the first accepted name that has a value", async () => {
    const { data } = await toRows([
      feature({ ...COMPLETE, productionQuantity: null, production: "850" }),
    ]);

    expect(data[0].productionQuantity).toBe(850);
  });

  it("names each missing mandatory attribute and the feature, in each language", async () => {
    const features = [
      feature({ id: "F-1", ...COMPLETE, producerName: null }),
      feature({ ...COMPLETE, cropType: "  " }, { position: 2 }),
    ];

    expect((await toRows(features, { language: "es" })).errorMessages).toEqual([
      "Falta dato obligatorio (producerName / PRODUCTOR) en el elemento 1 (ID F-1)",
      "Falta dato obligatorio (cropType / CULTIVO) en el elemento 2",
    ]);
    expect((await toRows(features, { language: "en" })).errorMessages).toEqual([
      "Missing mandatory data (producerName / PRODUCTOR) in feature 1 (ID F-1)",
      "Missing mandatory data (cropType / CULTIVO) in feature 2",
    ]);
  });

  it("uses a KML placemark's name as its id only when it has no id", async () => {
    const features = [
      feature({ Name: "Finca 1", ...COMPLETE }),
      feature({ Name: "Finca 2", id: "F-2", ...COMPLETE }, { position: 2 }),
    ];

    const kml = await toRows(features, { useNameAsId: true });
    const geoJson = await toRows(features);

    expect(kml.data.map((row) => row.id)).toEqual(["Finca 1", "F-2"]);
    expect(geoJson.data.map((row) => row.id)).toEqual([null, "F-2"]);
  });

  it("reports the API's per-feature geometry problems in the user's language", async () => {
    const line = feature(
      { id: "F-9", ...COMPLETE },
      {
        geometryType: null,
        farmCoordinates: null,
        errors: [
          {
            code: "unsupported_geometry",
            message: "The feature is a LineString",
            params: { geometryType: "LineString" },
          },
        ],
      }
    );

    expect((await toRows([line])).errorMessages).toEqual([
      "Hay un LineString en el elemento 1 (ID F-9): una parcela debe ser un polígono o un punto",
    ]);
  });
});

describe("geoFeaturesToFarmRows' production dates", () => {
  it("reads a start and an end day", async () => {
    const { data, errorMessages } = await toRows([
      feature({ ...COMPLETE, productionDate: "2024-01-01", FECHA_FIN: "30/06/2024" }),
    ]);
    expect(errorMessages).toEqual([]);
    expect(data[0].productionDate).toBe("2024-01-01");
    expect(data[0].productionDateEnd).toBe("2024-06-30");
  });

  it("reads a date-time as its day", async () => {
    const { data } = await toRows([
      feature({ ...COMPLETE, productionDate: "2025-01-15T00:00:00" }),
    ]);
    expect(data[0].productionDate).toBe("2025-01-15");
  });

  it("leaves the end date null without it", async () => {
    const { data } = await toRows([feature(COMPLETE)]);
    expect(data[0].productionDateEnd).toBeNull();
  });

  it("reports an unreadable date with its value", async () => {
    const { errorMessages } = await toRows([
      feature({ ...COMPLETE, productionDate: "15/13/2024" }),
    ]);
    expect(errorMessages).toEqual([
      "Fecha de producción inválida (15/13/2024) en el elemento 1. Usa dd/mm/aaaa o aaaa-mm-dd",
    ]);
  });

  it("reports an unreadable end date", async () => {
    const { errorMessages } = await toRows(
      [feature({ ...COMPLETE, productionDateEnd: "mañana" })],
      { language: "en" }
    );
    expect(errorMessages).toEqual([
      "Invalid production end date (mañana) in feature 1. Use dd/mm/yyyy or yyyy-mm-dd",
    ]);
  });

  it("reports an end before the start", async () => {
    const { errorMessages } = await toRows([
      feature({ ...COMPLETE, productionDate: "2024-06-30", productionDateEnd: "2024-01-01" }),
    ]);
    expect(errorMessages).toEqual([
      "La fecha de fin de producción es anterior a la de inicio en el elemento 1",
    ]);
  });
});

describe("geoFeaturesToFarmRows' row problems", () => {
  it("returns only the rows and their problems", async () => {
    const { t } = await createTestI18n("es");
    const result = geoFeaturesToFarmRows(
      { format: "geojson", features: [feature({ id: "F-1", ...COMPLETE })] },
      t,
      "es",
      "CR"
    );

    expect(Object.keys(result).sort()).toEqual(["errorMessages", "rowProblems", "rows"]);
  });

  it("keeps each feature's problems on its own row", async () => {
    const { rowProblems } = await toRows([
      feature({ id: "F-1", ...COMPLETE }, { position: 1 }),
      feature({ id: "F-2", ...COMPLETE, producerName: null }, { position: 2 }),
      feature(
        { id: "F-3", ...COMPLETE },
        {
          position: 3,
          geometryType: null,
          farmCoordinates: null,
          errors: [
            {
              code: "unsupported_geometry",
              message: "The feature is a LineString",
              params: { geometryType: "LineString" },
            },
          ],
        }
      ),
    ]);

    expect(rowProblems).toHaveLength(3);
    expect(rowProblems[0]).toEqual({ otherCountry: null, errors: [], missing: [] });
    expect(rowProblems[1].missing).toEqual(["producerName"]);
    expect(rowProblems[1].errors).toHaveLength(1);
    expect(rowProblems[2].missing).toEqual([]);
    expect(rowProblems[2].errors).toHaveLength(1);
    expect(rowProblems[2].errors[0]).toContain("F-3");
  });

  it("flags the feature that declares another country, one message per row", async () => {
    const { rowProblems } = await toRows(
      [
        feature({ id: "F-1", ...COMPLETE, ProducerCountry: "CO" }),
        feature({ id: "F-2", ...COMPLETE, ProducerCountry: "CR" }),
      ],
      { country: "CR" }
    );

    expect(rowProblems[0].otherCountry).toContain("Colombia");
    expect(rowProblems[1].otherCountry).toBeNull();
  });
});

describe("geoFeatureId", () => {
  it("reads the id attribute in any case, as trimmed text", () => {
    expect(geoFeatureId({ ID: " F-1 " }, false)).toBe("F-1");
    expect(geoFeatureId({ id: 7 }, false)).toBe("7");
  });

  it("falls back to the name only in a KML or KMZ", () => {
    expect(geoFeatureId({ Name: "Finca 1" }, true)).toBe("Finca 1");
    expect(geoFeatureId({ Name: "Finca 1" }, false)).toBeNull();
    expect(geoFeatureId({ id: "F-1", Name: "Finca 1" }, true)).toBe("F-1");
  });
});

describe("isGeoFile", () => {
  it("tells geo files from the Excel template by extension", () => {
    for (const name of ["a.geojson", "a.JSON", "a.kml", "a.KMZ", "a.zip"])
      expect(isGeoFile(new File([], name))).toBe(true);
    for (const name of ["a.xlsx", "a.xls", "a"])
      expect(isGeoFile(new File([], name))).toBe(false);
  });

  it("is accepted by the drop zone along with the template", () => {
    expect(Object.values(UPLOAD_FILE_ACCEPT).flat().sort()).toEqual(
      [".geojson", ".json", ".kml", ".kmz", ".xls", ".xlsx", ".zip"].sort()
    );
  });
});

const CERT_RFA = makeCustomField({ id: "cert_rfa" });
const CO_FIELDS: UploadField[] = [...defaultUploadFields, CERT_RFA];
const withField = (id: string, patch: Record<string, unknown>): UploadField[] =>
  CO_FIELDS.map((field) =>
    field.id === id ? ({ ...field, ...patch } as UploadField) : field
  );

describe("geoFeaturesToFarmRows with the country's fields", () => {
  it("reads the default fields and no fields exactly alike, without attributes", async () => {
    const features = [
      feature({ id: "F-1", ...COMPLETE, region: "Cauca", cert_rfa: "RFA-1" }),
      feature({ ...COMPLETE, producerName: null }, { position: 2 }),
    ];

    const none = await toRows(features);
    const defaults = await toRows(features, { fields: defaultUploadFields });

    expect(defaults).toEqual(none);
    expect(none.data.every((row) => !("attributes" in row))).toBe(true);
    expect(none.data[0]).toMatchObject({ region: "Cauca", documents: [] });
  });

  it("reads a custom field from a GeoJSON property named as its key", async () => {
    const { data, errorMessages } = await toRows(
      [feature({ ...COMPLETE, cert_rfa: "RFA-123" })],
      { fields: CO_FIELDS }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].attributes).toEqual({ cert_rfa: "RFA-123" });
  });

  it("reads it from a Shapefile name and from the label, ignoring case and spaces", async () => {
    const { data } = await toRows(
      [
        feature({ ...COMPLETE, CERT_RFA: "RFA-1" }),
        feature({ ...COMPLETE, "  certificación   RFA ": "RFA-2" }, { position: 2 }),
        feature({ ...COMPLETE, "RFA certification": "RFA-3" }, { position: 3 }),
      ],
      { fields: CO_FIELDS }
    );

    expect(data.map((row) => row.attributes)).toEqual([
      { cert_rfa: "RFA-1" },
      { cert_rfa: "RFA-2" },
      { cert_rfa: "RFA-3" },
    ]);
  });

  it("flags a required custom field that a feature lacks, as missing data", async () => {
    const fields = withField("cert_rfa", { required: true });
    const features = [
      feature({ ...COMPLETE, cert_rfa: "RFA-1" }),
      feature({ ...COMPLETE, cert_rfa: "  " }, { position: 2 }),
    ];

    const es = await toRows(features, { fields });
    const en = await toRows(features, { fields, language: "en" });

    expect(es.rowProblems[0]).toMatchObject({ errors: [], missing: [] });
    expect(es.rowProblems[1].missing).toEqual(["attr:cert_rfa"]);
    expect(es.rowProblems[1].errors).toEqual([
      "Falta dato obligatorio (cert_rfa / CERT_RFA) en el elemento 2",
    ]);
    expect(en.rowProblems[1].errors).toEqual([
      "Missing mandatory data (cert_rfa / CERT_RFA) in feature 2",
    ]);
  });

  it("does not require a custom field that is optional", async () => {
    const { data, rowProblems } = await toRows([feature(COMPLETE)], { fields: CO_FIELDS });

    expect(rowProblems[0]).toMatchObject({ errors: [], missing: [] });
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("checks custom values as the Excel reader does", async () => {
    const fields = [
      ...defaultUploadFields,
      makeCustomField({ id: "volumen", type: "number", label: { es: "Volumen", en: "Volume" } }),
      makeCustomField({ id: "informe", type: "link", label: { es: "Informe", en: "Report" } }),
      makeCustomField({ id: "auditoria", type: "date", label: { es: "Auditoría", en: "Audit" } }),
    ];

    const ok = await toRows([feature({ ...COMPLETE, volumen: "1200.5" })], { fields });
    const bad = await toRows(
      [
        feature({ ...COMPLETE, volumen: "abc" }),
        feature({ ...COMPLETE, informe: "javascript:alert(1)" }, { position: 2 }),
        feature({ ...COMPLETE, auditoria: "31/02/2024" }, { position: 3 }),
      ],
      { fields }
    );

    expect(ok.data[0].attributes).toEqual({ volumen: 1200.5 });
    expect(bad.rowProblems.map(({ errors }) => errors)).toEqual([
      ["«Volumen» (abc) en el elemento 1 no es un número válido: en español los decimales se escriben con coma y, si quieres, los miles con punto (1.234,5)."],
      ["Valor inválido en «Informe» (javascript:alert(1)) en el elemento 2"],
      ["Valor inválido en «Auditoría» (31/02/2024) en el elemento 3"],
    ]);
    expect(bad.rowProblems.every(({ missing }) => missing.length === 0)).toBe(true);
  });

  it("names the field in the page language and cuts a text that is too long", async () => {
    const { rowProblems } = await toRows(
      [feature({ ...COMPLETE, cert_rfa: "x".repeat(501) })],
      { fields: CO_FIELDS, language: "en" }
    );

    expect(rowProblems[0].errors).toEqual([
      "The value of “RFA certification” is longer than 500 characters in feature 1",
    ]);
  });

  it("drops a disabled region, and flags a required one that is missing", async () => {
    const disabled = await toRows([feature({ ...COMPLETE, region: "Cauca" })], {
      fields: withField("region", { enabled: false }),
    });
    const required = await toRows([feature(COMPLETE)], {
      fields: withField("region", { required: true }),
    });

    expect(disabled.data[0]).not.toHaveProperty("region");
    expect(required.rowProblems[0].missing).toEqual(["region"]);
    expect(required.rowProblems[0].errors).toEqual([
      "Falta dato obligatorio (region / REGION) en el elemento 1",
    ]);
  });

  it("reads documents from the document names and the Shapefile names", async () => {
    const { data, errorMessages } = await toRows(
      [
        feature({
          ...COMPLETE,
          documentUrl1: "https://example.org/a.pdf",
          DOC2_NOM: "Mapa",
          DOC2_URL: "https://example.org/b.pdf",
        }),
      ],
      { fields: CO_FIELDS }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].documents).toEqual([
      { name: "", url: "https://example.org/a.pdf" },
      { name: "Mapa", url: "https://example.org/b.pdf" },
    ]);
    expect(data[0]).not.toHaveProperty("documentUrl1");
    expect(data[0]).not.toHaveProperty("documentName2");
  });

  it("reads documents without ever flagging a missing one", async () => {
    const { data, rowProblems } = await toRows(
      [
        feature({ ...COMPLETE, documentUrl1: "https://example.org/a.pdf" }),
        feature({ ...COMPLETE }, { position: 2 }),
      ],
      { fields: withField("documents", { required: true }) }
    );

    expect(data[0].documents).toHaveLength(1);
    expect(data[1].documents).toEqual([]);
    expect(rowProblems.map(({ missing }) => missing)).toEqual([[], []]);
    expect(rowProblems.flatMap(({ errors }) => errors)).toEqual([]);
  });

  describe("without production data", () => {
    const without = defaultUploadFields.map((field) =>
      ["productionDate", "production", "cropType"].includes(field.id)
        ? ({ ...field, enabled: false, required: false } as UploadField)
        : field
    );
    const optional = defaultUploadFields.map((field) =>
      ["productionDate", "production", "cropType"].includes(field.id)
        ? ({ ...field, required: false } as UploadField)
        : field
    );

    it("adds the farms of a country without production data without missing data", async () => {
      const { data, rowProblems } = await toRows(
        [feature({ producerName: "María Muñoz" })],
        { fields: without }
      );

      expect(rowProblems[0].missing).toEqual([]);
      expect(rowProblems[0].errors).toEqual([]);
      expect(data[0]).toMatchObject({ producerName: "María Muñoz" });
      expect(data[0].productionDate ?? null).toBeNull();
      expect(data[0].productionQuantity ?? null).toBeNull();
    });

    it("ignores the production attributes a file still carries", async () => {
      const { data } = await toRows([feature({ ...COMPLETE })], { fields: without });

      expect(data[0].productionQuantity ?? null).toBeNull();
      expect(data[0].cropType ?? null).toBeNull();
    });

    it("asks for the unit of a quantity even when production is optional", async () => {
      const { rowProblems } = await toRows(
        [
          feature({ producerName: "María Muñoz", productionQuantity: 12 }),
          feature({ producerName: "María Muñoz" }, { position: 2 }),
        ],
        { fields: optional }
      );

      expect(rowProblems[0].missing).toEqual(["productionQuantityUnit"]);
      expect(rowProblems[0].errors).toEqual([
        "Falta dato obligatorio (productionQuantityUnit / UNIDAD) en el elemento 1",
      ]);
      expect(rowProblems[1].missing).toEqual([]);
    });

    it("asks for the start date of an end date, once", async () => {
      const { rowProblems } = await toRows(
        [feature({ producerName: "María Muñoz", productionDateEnd: "2025-05-01" })],
        { fields: defaultUploadFields }
      );

      expect(rowProblems[0].missing.filter((column) => column === "productionDate")).toHaveLength(
        1
      );
    });
  });

  it("reads a fixed name as the fixed attribute, never as a custom field", async () => {
    const fields = [
      ...defaultUploadFields,
      makeCustomField({ id: "cultivo", label: { es: "Producer name", en: "Cultivo en" } }),
    ];

    const { data, rowProblems } = await toRows(
      [feature({ ...COMPLETE, cropType: null, CULTIVO: "Café", "Producer name": "Ana" })],
      { fields }
    );

    expect(data[0]).toMatchObject({ cropType: "Café", producerName: "María Muñoz" });
    expect(data[0]).not.toHaveProperty("attributes");
    expect(rowProblems[0].errors).toEqual([]);
  });

  it("reads a GeoJSON exported with the custom fields under their key, no documents", async () => {
    const { data, errorMessages } = await toRows(
      [
        feature({
          ProducerName: "Luis Mora",
          ProducerCountry: "CR",
          ProductionPlace: "Finca Sol",
          Area: 3.5,
          productionDate: "2024-11-25",
          production: 1250.5,
          productionQuantityUnit: "kg",
          cropType: "Café",
          cert_rfa: "RFA-9",
        }),
      ],
      { fields: CO_FIELDS }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0]).toMatchObject({
      producerName: "Luis Mora",
      area: 3.5,
      productionQuantity: 1250.5,
      documents: [],
      attributes: { cert_rfa: "RFA-9" },
    });
  });
});

describe("geoFeaturesToFarmRows' ambiguous numbers", () => {
  const PESO = makeCustomField({
    id: "peso",
    type: "number",
    label: { es: "Peso", en: "Weight" },
  });
  const WITH_PESO: UploadField[] = [...defaultUploadFields, PESO];

  it.each<[TestLocale, string]>([
    [
      "es",
      "«productionQuantity / CANTIDAD» (1.200) en el elemento 1 puede leerse como mil o como decimal. Escribe el número sin separador de miles (1200).",
    ],
    [
      "en",
      "“productionQuantity / CANTIDAD” (1.200) in feature 1 can be read as a thousand or as a decimal. Write the number without a thousands separator (1200).",
    ],
  ])("rejects a production quantity of 1.200 in %s", async (language, message) => {
    const { data, errorMessages } = await toRows(
      [feature({ ...COMPLETE, productionQuantity: "1.200" })],
      { language }
    );

    expect(errorMessages).toEqual([message]);
    expect(data[0].productionQuantity).toBe("1.200");
  });

  it("marks a negative area of a feature as out of range, and not a zero", async () => {
    const negative = await toRows([feature({ ...COMPLETE, area: -3 })]);
    const zero = await toRows([feature({ ...COMPLETE, area: 0 })]);

    expect(negative.errorMessages).toEqual([
      "«area / AREA_HA» (-3) en el elemento 1 debe ser un número positivo y finito.",
    ]);
    expect(zero.errorMessages).toEqual([]);
  });

  it("rejects an area of 2.500", async () => {
    const { data, errorMessages } = await toRows([
      feature({ ...COMPLETE, area: "2.500" }),
    ]);

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("area / AREA_HA");
    expect(errorMessages[0]).toContain("2.500");
    expect(data[0].area).toBe("2.500");
  });

  it.each<TestLocale>(["es", "en"])(
    "rejects a Shapefile's CANTIDAD of 1,200 in %s",
    async (language) => {
      const { data, errorMessages } = await toRows(
        [feature({ ...COMPLETE, productionQuantity: null, CANTIDAD: "1,200" })],
        { language }
      );

      expect(errorMessages).toHaveLength(1);
      expect(errorMessages[0]).toContain("1,200");
      expect(data[0].productionQuantity).toBe("1,200");
    }
  );

  it.each<[TestLocale, string]>([
    ["es", "Peso"],
    ["en", "Weight"],
  ])("rejects a custom number of 2.500 naming its label in %s", async (language, label) => {
    const { data, errorMessages } = await toRows(
      [feature({ ...COMPLETE, peso: "2.500" })],
      { fields: WITH_PESO, language }
    );

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain(label);
    expect(errorMessages[0]).toContain("2.500");
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it.each<TestLocale>(["es", "en"])(
    "still reads a plain decimal as a number in %s",
    async (language) => {
      const { data, errorMessages } = await toRows(
        [
          feature({ ...COMPLETE, productionQuantity: "1200.5", area: "0.500" }),
          feature({ ...COMPLETE, productionQuantity: 1200, area: 2500 }, { position: 2 }),
        ],
        { language }
      );

      expect(errorMessages).toEqual([]);
      expect(data[0]).toMatchObject({ productionQuantity: 1200.5, area: 0.5 });
      expect(data[1]).toMatchObject({ productionQuantity: 1200, area: 2500 });
    }
  );

  it("keeps a number with two kinds of separator for the API", async () => {
    const { data, errorMessages } = await toRows([
      feature({ ...COMPLETE, productionQuantity: "1.234,5" }),
    ]);

    expect(errorMessages).toEqual([]);
    expect(data[0].productionQuantity).toBe("1.234,5");
  });
});

describe("geoFeaturesToFarmRows' numbers in the wrong format for the page", () => {
  const PESO = makeCustomField({
    id: "peso",
    type: "number",
    label: { es: "Peso", en: "Weight" },
  });
  const WITH_PESO: UploadField[] = [...defaultUploadFields, PESO];

  it("rejects a production quantity of 1,234.5 in Spanish, saying decimals take a comma", async () => {
    const { errorMessages } = await toRows(
      [feature({ ...COMPLETE, productionQuantity: "1,234.5" })],
      { language: "es" }
    );

    expect(errorMessages).toEqual([
      "«productionQuantity / CANTIDAD» (1,234.5) en el elemento 1 no es un número válido: en español los decimales se escriben con coma y, si quieres, los miles con punto (1.234,5).",
    ]);
  });

  it("rejects a Shapefile's CANTIDAD of 3,50 in English, saying decimals take a point", async () => {
    const { errorMessages } = await toRows(
      [feature({ ...COMPLETE, productionQuantity: null, CANTIDAD: "3,50" })],
      { language: "en" }
    );

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("3,50");
    expect(errorMessages[0]).toContain("in English, decimals are written with a point");
  });

  it("rejects a custom number of 2,5 in English naming its label", async () => {
    const { data, errorMessages } = await toRows(
      [feature({ ...COMPLETE, peso: "2,5" })],
      { fields: WITH_PESO, language: "en" }
    );

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("Weight");
    expect(errorMessages[0]).toContain("is not a valid number");
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("reads a custom number of 2,5 in Spanish", async () => {
    const { data, errorMessages } = await toRows(
      [feature({ ...COMPLETE, peso: "2,5" })],
      { fields: WITH_PESO, language: "es" }
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].attributes).toEqual({ peso: "2,5" });
  });
});

describe("geoFeaturesToFarmRows' attribute names written in different case", () => {
  const fields: UploadField[] = [
    ...defaultUploadFields,
    makeCustomField({ id: "certificac", required: true }),
  ];

  it("reads the spelling that has a value, whichever comes last", async () => {
    const { data, rowProblems } = await toRows(
      [
        feature({ ...COMPLETE, CERTIFICAC: null, certificac: "RFA-G-101" }),
        feature({ ...COMPLETE, certificac: "RFA-G-102" }, { position: 2 }),
        feature(
          { ...COMPLETE, CERTIFICAC: "RFA-G-103", certificac: null },
          { position: 3 }
        ),
      ],
      { fields }
    );

    expect(data.map((row) => row.attributes)).toEqual([
      { certificac: "RFA-G-101" },
      { certificac: "RFA-G-102" },
      { certificac: "RFA-G-103" },
    ]);
    expect(rowProblems.map(({ missing }) => missing)).toEqual([[], [], []]);
  });

  it("keeps the first spelling's value when both have one", async () => {
    const { data } = await toRows(
      [feature({ ...COMPLETE, CERTIFICAC: "RFA-FIRST", certificac: "RFA-SECOND" })],
      { fields }
    );

    expect(data[0].attributes).toEqual({ certificac: "RFA-FIRST" });
  });

  it("reads a mixed column as the API answers it: plain numbers, and the ambiguous one rejected", async () => {
    const { data, errorMessages } = await toRows([
      feature({ ...COMPLETE, productionQuantity: "1500" }),
      feature({ ...COMPLETE, productionQuantity: "1.200" }, { position: 2 }),
    ]);

    expect(data[0].productionQuantity).toBe(1500);
    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("1.200");
    expect(errorMessages[0]).toContain("elemento 2");
  });
});

describe("geoIssueText", () => {
  it("interpolates a param named like an i18next option", async () => {
    const { t } = await createTestI18n("en");
    const issue = {
      code: "unsupported_geometry",
      message: "The feature is a LineString",
      params: { geometryType: "LineString", lng: -200 },
    };

    expect(geoIssueText(t, issue)).toBe(
      geoIssueText(t, { ...issue, params: { geometryType: "LineString" } })
    );
  });

  it("falls back to the API's message for an unknown code", async () => {
    const { t } = await createTestI18n("en");
    const issue = { code: "brand_new", message: "Brand new", params: { lng: 5 } };

    expect(geoIssueText(t, issue, "Feature 2")).toBe("Feature 2: Brand new");
  });
});
