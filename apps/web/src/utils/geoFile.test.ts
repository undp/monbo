import { describe, expect, it } from "vitest";
import type { ImportedFeature } from "@/interfaces/Farm";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeFarm, makePolygonFarm } from "@/test/factories";
import { generateGeoJsonFeature } from "./geojson";
import {
  geoFeatureId,
  geoFeaturesToFarmRows,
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
  }: { language?: TestLocale; country?: string | null; useNameAsId?: boolean } = {}
) => {
  const { t } = await createTestI18n(language);
  const { rows, errorMessages, rowProblems } = geoFeaturesToFarmRows(
    { format: useNameAsId ? "kml" : "geojson", features },
    t,
    language,
    country
  );
  return { data: rows, errorMessages, rowProblems };
};

/** A farm exported by Monbo's GeoJSON download, as /farms/import reads it back. */
const exported = (farm: Parameters<typeof generateGeoJsonFeature>[0]) => {
  const { properties, geometry } = generateGeoJsonFeature(farm);
  return feature(properties as ImportedFeature["properties"], {
    geometryType: geometry.type,
  });
};

describe("geoFeaturesToFarmRows", () => {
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
      "Este archivo tiene fincas en Colombia. Monbo analiza un país a la vez: sube solo las fincas de Costa Rica, o elige otro país.",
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
      "Hay un LineString en el elemento 1 (ID F-9): una finca debe ser un polígono o un punto",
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
