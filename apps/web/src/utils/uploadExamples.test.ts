import JSZip from "jszip";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { importGeoFile } from "@/api/farms";
import { getUploadExamples } from "@/config/uploadExamples";
import type { ImportedFeature, ImportedFile } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import {
  readExampleFixture,
  readPublicFile,
  readTemplateFixture,
  toFile,
} from "@/test/files";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { geoAttributeAcceptedNames, type GeoAttributeKey } from "./geoAttributes";
import { normalizeHeader } from "./templateHeaders";
import {
  SHAPEFILE_EXAMPLE_ATTRIBUTES,
  buildCountryFile,
} from "./countryFiles";
import {
  COORDINATE_COLUMNS,
  GEO_FILE_EXCEL_MANDATORY_HEADERS,
  TEMPLATE_COLUMNS,
  getHeaderKey,
  loadExcelFileFarmsData,
} from "./excel";
import {
  readExcelSource,
  readGeoFileWithExcel,
  readGeoSource,
  sourceErrors,
  sourceRows,
  uploadSummary,
} from "./uploadSources";

// The example files each upload card offers, and option 3's template, read by the
// web's real readers. The Excel examples are generated in the browser (the default
// ones in src/test/fixtures/upload-examples/ are the reference they must match, as
// is the GeoJSON); the KML and the Shapefile are static, made by
// scripts/generate-upload-examples.py. The geo files are read by /farms/import in
// production: the API's tests/modules/farms/test_upload_examples.py sends them
// through it (GDAL) and through /farms/parse. Here the API is mocked with what it
// returns for each file: its features' attributes as written, in file order.

vi.mock("@/api/farms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/farms")>()),
  importGeoFile: vi.fn(),
}));

const LOCALES: TestLocale[] = ["es", "en"];
const COUNTRY = "CR";

type Example = keyof ReturnType<typeof getUploadExamples>;

// The paths the cards link to
const examplePath = (locale: TestLocale, example: Example) =>
  getUploadExamples(locale)[example].replace(/^\//, "");

const generatedExcel = async (
  locale: TestLocale,
  file: "example" | "exampleGeo",
  fields: UploadField[] = defaultUploadFields
) => {
  const { t } = await createTestI18n(locale);
  const { blob, name } = await buildCountryFile(file, {
    fields,
    country: COUNTRY,
    t,
    language: locale,
    report: null,
  });
  return toFile(await blob.arrayBuffer(), name);
};

const staticExcel = (locale: TestLocale, example: "excel" | "geoExcel") =>
  toFile(readExampleFixture(locale, example), `${example}-${locale}.xlsx`);

const exampleFile = (locale: TestLocale, example: Example) => {
  const relativePath = examplePath(locale, example);
  return toFile(readPublicFile(relativePath), relativePath.split("/").pop()!);
};

const geojsonFixtureText = (locale: TestLocale) =>
  new TextDecoder().decode(readExampleFixture(locale, "geojson"));

const geojsonFixtureFile = (locale: TestLocale) =>
  toFile(
    readExampleFixture(locale, "geojson"),
    locale === "en" ? "example-farms-with-data.geojson" : "ejemplo-parcelas-con-datos.geojson"
  );

const exampleText = (locale: TestLocale, example: Example) =>
  new TextDecoder().decode(readPublicFile(examplePath(locale, example)));

const geoTemplateBytes = (locale: TestLocale) =>
  readTemplateFixture(locale, "geo");

const context = async (locale: TestLocale) => ({
  ...(await createTestI18n(locale)),
  language: locale,
  selectedCountry: COUNTRY,
  fields: defaultUploadFields,
});

/** What /farms/import answers for the file, mocked for the next read. */
const mockImport = (imported: ImportedFile) =>
  vi.mocked(importGeoFile).mockResolvedValueOnce(imported);

const feature = (
  position: number,
  properties: ImportedFeature["properties"],
  geometryType: "Point" | "Polygon",
  farmCoordinates: string
): ImportedFeature => ({
  position,
  properties,
  geometryType,
  farmCoordinates,
  errors: [],
});

type Position = [number, number];
type GeoJsonGeometry =
  | { type: "Point"; coordinates: Position }
  | { type: "Polygon"; coordinates: Position[][] };

const wkt = (geometry: GeoJsonGeometry) => {
  const pair = ([x, y]: Position) => `${x} ${y}`;
  return geometry.type === "Point"
    ? `POINT (${pair(geometry.coordinates)})`
    : `POLYGON (${geometry.coordinates
        .map((ring) => `(${ring.map(pair).join(", ")})`)
        .join(", ")})`;
};

const geoJsonImport = (locale: TestLocale): ImportedFile => {
  const collection = JSON.parse(geojsonFixtureText(locale)) as {
    features: {
      properties: ImportedFeature["properties"];
      geometry: GeoJsonGeometry;
    }[];
  };
  return {
    format: "geojson",
    features: collection.features.map(({ properties, geometry }, index) =>
      feature(index + 1, properties, geometry.type, wkt(geometry))
    ),
  };
};

/** A dBASE table's records, as text: enough for the Shapefile's attributes. */
const readDbf = (bytes: Uint8Array): Record<string, string | null>[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(4, true);
  const headerLength = view.getUint16(8, true);
  const recordLength = view.getUint16(10, true);
  const text = new TextDecoder();
  const fields: { name: string; length: number }[] = [];
  // 32-byte descriptors after the 32-byte header, up to a 0x0D terminator
  for (let at = 32; bytes[at] !== 0x0d; at += 32) {
    const name = text.decode(bytes.subarray(at, at + 11)).replace(/\0+$/, "");
    fields.push({ name, length: bytes[at + 16] });
  }
  return Array.from({ length: count }, (_, index) => {
    // Each record starts with its deletion flag
    let at = headerLength + index * recordLength + 1;
    return Object.fromEntries(
      fields.map(({ name, length }) => {
        const value = text.decode(bytes.subarray(at, at + length)).trim();
        at += length;
        return [name, value === "" ? null : value];
      })
    );
  });
};

/** The zipped Shapefiles' features, polygons and points. The geometry isn't read:
 * attributes are what the web maps, and the API test checks the shapes. */
const shapefileImport = async (locale: TestLocale): Promise<ImportedFile> => {
  const zip = await JSZip.loadAsync(readPublicFile(examplePath(locale, "shapefile")));
  const tables = Object.keys(zip.files).filter((name) => name.endsWith(".dbf"));
  const features: ImportedFeature[] = [];
  for (const table of tables.sort()) {
    const shp = await zip.file(table.replace(/\.dbf$/, ".shp"))!.async("uint8array");
    // The shape type is at byte 32 of the .shp header: 1 point, 5 polygon
    const isPoint = new DataView(shp.buffer, shp.byteOffset).getInt32(32, true) === 1;
    const records = readDbf(await zip.file(table)!.async("uint8array"));
    records.forEach((properties) =>
      features.push(
        isPoint
          ? feature(features.length + 1, properties, "Point", "POINT (0 0)")
          : feature(
              features.length + 1,
              properties,
              "Polygon",
              "POLYGON ((0 0, 1 0, 1 1, 0 0))"
            )
      )
    );
  }
  return { format: "shapefile", features };
};

/** A KML's placemarks as /farms/import reads them: the name, and no ID attribute. */
const kmlImport = (locale: TestLocale): ImportedFile => {
  const kml = new DOMParser().parseFromString(
    exampleText(locale, "kml"),
    "application/xml"
  );
  return {
    format: "kml",
    features: [...kml.getElementsByTagName("Placemark")].map((placemark, index) => {
      const isPoint = placemark.getElementsByTagName("Point").length > 0;
      return feature(
        index + 1,
        {
          id: null,
          Name: placemark.getElementsByTagName("name")[0].textContent,
          description: null,
        },
        isPoint ? "Point" : "Polygon",
        isPoint ? "POINT (0 0)" : "POLYGON ((0 0, 1 0, 1 1, 0 0))"
      );
    }),
  };
};

const ids = (prefix: string, from: number) =>
  Array.from({ length: 5 }, (_, i) => `${prefix}-${String(from + i).padStart(3, "0")}`);

beforeEach(() => {
  vi.mocked(importGeoFile).mockReset();
});

describe.each(LOCALES)("the %s upload examples", (locale) => {
  it("option 1: the template with coordinates", async () => {
    const source = await readExcelSource(
      await generatedExcel(locale, "example"),
      await context(locale)
    );

    expect(sourceErrors(source)).toEqual([]);
    const rows = sourceRows(source);
    expect(rows.map((row) => row.id)).toEqual(ids("E1", 1));
    expect(new Set(rows.map((row) => row.coordinatesFormat))).toEqual(
      new Set(["GeoJSON", "WKT"])
    );
    expect(rows.filter((row) => row.geometryType === "Point")).toMatchObject([
      { area: 2.5 },
    ]);
  });

  it("option 2: a GeoJSON with the accepted attribute names", async () => {
    mockImport(geoJsonImport(locale));
    const source = await readGeoSource(
      geojsonFixtureFile(locale),
      await context(locale)
    );

    expect(sourceErrors(source)).toEqual([]);
    const rows = sourceRows(source);
    expect(rows.map((row) => row.id)).toEqual(ids("E2", 1));
    expect(rows[0]).toMatchObject({
      producerName: "Ana Lucía Mora",
      productionDate: "2025-02-14",
      productionQuantity: 1850,
      productionQuantityUnit: "kg",
      region: "Alajuela",
    });
    expect(uploadSummary([source])).toMatchObject({ polygons: 4, points: 1 });
  });

  it("option 2: a zipped Shapefile of polygons and points, with the short names", async () => {
    mockImport(await shapefileImport(locale));
    const source = await readGeoSource(
      exampleFile(locale, "shapefile"),
      await context(locale)
    );

    expect(sourceErrors(source)).toEqual([]);
    const rows = sourceRows(source);
    expect(rows.map((row) => row.id).sort()).toEqual(ids("E2", 6));
    expect(rows.find((row) => row.geometryType === "Point")).toMatchObject({
      producerName: "Rosa Elena Jiménez",
      area: 2.5,
    });
    expect(uploadSummary([source])).toMatchObject({ polygons: 4, points: 1 });
  });

  it("option 3: a KML named by ID, joined to its Excel", async () => {
    mockImport(kmlImport(locale));
    const source = await readGeoFileWithExcel(
      exampleFile(locale, "kml"),
      await generatedExcel(locale, "exampleGeo"),
      await context(locale)
    );

    expect(sourceErrors(source)).toEqual([]);
    const rows = sourceRows(source);
    expect(rows.map((row) => row.id)).toEqual(ids("E3", 1));
    expect(rows.find((row) => row.geometryType === "Point")).toMatchObject({
      id: "E3-005",
      area: 2.5,
    });
  });

  it("option 3: its Excel has the option 3 template's mandatory data", async () => {
    const { t } = await createTestI18n(locale);
    const { data, errorMessages } = await loadExcelFileFarmsData(
      await generatedExcel(locale, "exampleGeo"),
      t,
      locale,
      COUNTRY,
      {
        fields: defaultUploadFields,
        variant: "geo",
        ignoredColumns: COORDINATE_COLUMNS,
      }
    );

    expect(errorMessages).toEqual([]);
    expect(data).toHaveLength(5);
  });
});

// The generated file has the template's empty "end date" column, the static one none.
const valuesOf = (source: Parameters<typeof sourceRows>[0]) =>
  sourceRows(source).map((row) =>
    Object.fromEntries(Object.entries(row).filter(([, value]) => value != null))
  );

describe.each(LOCALES)("the %s generated Excel examples", (locale) => {
  it("option 1 is read as the static example is", async () => {
    const generated = await readExcelSource(
      await generatedExcel(locale, "example"),
      await context(locale)
    );
    const reference = await readExcelSource(
      staticExcel(locale, "excel"),
      await context(locale)
    );

    expect(valuesOf(generated)).toEqual(valuesOf(reference));
  });

  it("option 3 is read as the static example is", async () => {
    mockImport(kmlImport(locale));
    const generated = await readGeoFileWithExcel(
      exampleFile(locale, "kml"),
      await generatedExcel(locale, "exampleGeo"),
      await context(locale)
    );
    mockImport(kmlImport(locale));
    const reference = await readGeoFileWithExcel(
      exampleFile(locale, "kml"),
      staticExcel(locale, "geoExcel"),
      await context(locale)
    );

    expect(valuesOf(generated)).toEqual(valuesOf(reference));
  });

  describe("under a configuration with required custom fields", () => {
    const customField = (
      type: "text" | "number" | "date" | "link"
    ): UploadField =>
      ({
        kind: "custom",
        id: `c_${type}`,
        type,
        label: { es: `Campo ${type}`, en: `Field ${type}` },
        example: null,
        enabled: true,
        required: true,
        inReport: true,
      }) as UploadField;
    const fields: UploadField[] = [
      ...defaultUploadFields.map((field) =>
        ["association", "region", "documents"].includes(field.id)
          ? ({ ...field, required: true } as UploadField)
          : field
      ),
      ...(["text", "number", "date", "link"] as const).map(customField),
    ];
    const configured = async () => ({
      ...(await context(locale)),
      fields,
    });
    const customValues = (row: { attributes?: unknown }) =>
      Object.keys((row.attributes ?? {}) as object).sort();

    it("option 1 uploads without errors", async () => {
      const source = await readExcelSource(
        await generatedExcel(locale, "example", fields),
        await configured()
      );

      expect(sourceErrors(source)).toEqual([]);
      const rows = sourceRows(source);
      expect(rows).toHaveLength(5);
      rows.forEach((row) =>
        expect(customValues(row)).toEqual(["c_date", "c_link", "c_number", "c_text"])
      );
    });

    it("option 3 uploads without errors", async () => {
      mockImport(kmlImport(locale));
      const source = await readGeoFileWithExcel(
        exampleFile(locale, "kml"),
        await generatedExcel(locale, "exampleGeo", fields),
        await configured()
      );

      expect(sourceErrors(source)).toEqual([]);
      const rows = sourceRows(source);
      expect(rows).toHaveLength(5);
      rows.forEach((row) =>
        expect(customValues(row)).toEqual(["c_date", "c_link", "c_number", "c_text"])
      );
    });
  });
});

describe.each(LOCALES)("the %s option 3 template", (locale) => {
  const headerRows = () => {
    const workbook = XLSX.read(geoTemplateBytes(locale), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json<(string | null)[]>(sheet, {
      header: 1,
      range: "A1:Z2",
      defval: null,
    });
  };

  it("has the main template's columns without the coordinates", () => {
    const [, headers] = headerRows();
    const keys = headers.filter((header) => header).map((h) => getHeaderKey(h!));

    expect(keys).toEqual(
      TEMPLATE_COLUMNS.filter((column) => !COORDINATE_COLUMNS.includes(column))
    );
  });

  it("flags the ID and the data as mandatory", () => {
    const [flags, headers] = headerRows();
    const flagged = headers
      .filter((header, index) => header && flags[index])
      .map((header) => getHeaderKey(header!));

    expect(flagged.sort()).toEqual([...GEO_FILE_EXCEL_MANDATORY_HEADERS].sort());
  });

  it("parses empty: the example row is not a farm", async () => {
    const { t } = await createTestI18n(locale);
    const result = await loadExcelFileFarmsData(
      toFile(geoTemplateBytes(locale), `template-geo-${locale}.xlsx`),
      t,
      locale,
      COUNTRY,
      {
        fields: defaultUploadFields,
        variant: "geo",
        ignoredColumns: COORDINATE_COLUMNS,
      }
    );

    expect(result).toEqual({
      data: [],
      errorMessages: [],
      rowProblems: [],
      rowsWithCoordinates: 0,
      fileErrors: [],
      rowNumbers: [],
      notices: [],
    });
  });
});

const generatedGeojsonImport = async (
  locale: TestLocale,
  fields: UploadField[]
): Promise<{ file: File; imported: ImportedFile }> => {
  const { t } = await createTestI18n(locale);
  const { blob, name } = await buildCountryFile("exampleGeojson", {
    fields,
    country: COUNTRY,
    t,
    language: locale,
    report: null,
  });
  const collection = JSON.parse(await blob.text()) as {
    features: {
      properties: ImportedFeature["properties"];
      geometry: GeoJsonGeometry;
    }[];
  };
  return {
    file: toFile(await blob.arrayBuffer(), name),
    imported: {
      format: "geojson",
      features: collection.features.map(({ properties, geometry }, index) =>
        feature(index + 1, properties, geometry.type, wkt(geometry))
      ),
    },
  };
};

describe.each(LOCALES)("the %s generated GeoJSON example", (locale) => {
  it("is read as the static example is", async () => {
    const { file, imported } = await generatedGeojsonImport(
      locale,
      defaultUploadFields
    );
    mockImport(imported);
    const generated = await readGeoSource(file, await context(locale));
    mockImport(geoJsonImport(locale));
    const reference = await readGeoSource(
      geojsonFixtureFile(locale),
      await context(locale)
    );

    expect(sourceRows(generated)).toHaveLength(5);
    expect(valuesOf(generated)).toEqual(valuesOf(reference));
  });

  it("uploads without errors under required custom fields of the four types", async () => {
    const fields: UploadField[] = [
      ...defaultUploadFields.map((field) =>
        ["association", "documents"].includes(field.id)
          ? ({ ...field, required: true } as UploadField)
          : field
      ),
      ...(["text", "number", "date", "link"] as const).map(
        (type) =>
          ({
            kind: "custom",
            id: `c_${type}`,
            type,
            label: { es: `Campo ${type}`, en: `Field ${type}` },
            example: null,
            enabled: true,
            required: true,
            inReport: true,
          }) as UploadField
      ),
    ];
    const { file, imported } = await generatedGeojsonImport(locale, fields);
    mockImport(imported);
    const source = await readGeoSource(file, {
      ...(await context(locale)),
      fields,
    });

    expect(sourceErrors(source)).toEqual([]);
    const rows = sourceRows(source);
    expect(rows).toHaveLength(5);
    rows.forEach((row) =>
      expect(Object.keys((row.attributes ?? {}) as object).sort()).toEqual([
        "c_date",
        "c_link",
        "c_number",
        "c_text",
      ])
    );
  });
});

describe("SHAPEFILE_EXAMPLE_ATTRIBUTES", () => {
  it.each(LOCALES)("%s: the static file fills each one on every record", async (locale) => {
    const zip = await JSZip.loadAsync(readPublicFile(examplePath(locale, "shapefile")));
    const tables = Object.keys(zip.files).filter((name) => name.endsWith(".dbf"));
    const records = (
      await Promise.all(
        tables.map(async (table) => readDbf(await zip.file(table)!.async("uint8array")))
      )
    ).flat();
    const fieldNames = Object.keys(records[0]);
    const valueOf = (record: Record<string, string | null>, attribute: GeoAttributeKey) => {
      const names = geoAttributeAcceptedNames(attribute);
      const found = fieldNames.find((name) => names.includes(normalizeHeader(name)));
      return found ? record[found] : null;
    };

    expect(records).toHaveLength(5);
    for (const attribute of SHAPEFILE_EXAMPLE_ATTRIBUTES) {
      expect(records.every((record) => valueOf(record, attribute as GeoAttributeKey) !== null), attribute).toBe(
        true
      );
    }
    expect(records.some((record) => valueOf(record, "association") === null)).toBe(true);
    expect(records.every((record) => valueOf(record, "documentUrl1") === null)).toBe(true);
  });
});
