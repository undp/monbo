import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import { MONBO_COLORS } from "@/config/colors";
import { argb } from "@/utils/excelLook";
import geoReservedNames from "@/test/fixtures/geoReservedNames.json";
import { readTemplateFixture, toFile } from "@/test/files";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { InconsistentPolygonData } from "@/interfaces/PolygonValidation";
import { MapData } from "@/interfaces/LayerAnalysis";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import {
  SheetData,
  TEMPLATE_COLUMNS,
  generateExcel,
  getHeaderKey,
  loadExcelFileFarmsData,
} from "./excel";
import {
  makeCategory,
  makeCustomField,
  makeFarm,
  makeFrontierCategory,
  makeMapResults,
  makeMultiPolygonFarm,
  makeRuntimeConfig,
} from "@/test/factories";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import {
  FarmTooLargeForExcelError,
  buildLayerSheets,
  buildPolygonValidationSheets,
  exportColumns,
  exportTemplateRows,
  farmToTemplateRow,
} from "./resultsExport";

// The Excel exports, written and read back the way users download and upload them.

const LOCALES: TestLocale[] = ["es", "en"];
const COUNTRY = "CR";
const RING = [
  { lng: -84.37, lat: 10.14 },
  { lng: -84.36, lat: 10.14 },
  { lng: -84.36, lat: 10.15 },
  { lng: -84.37, lat: 10.14 },
];

const POLYGON_FARM: FarmData = {
  id: "F01",
  producer: "Ana Pérez",
  producerId: "",
  cropType: "Café Arábica",
  productionPeriod: { start: "2024-11-25", end: "2024-11-25" },
  // A decimal quantity: written as text, a Spanish upload rejects "1200.5"
  production: 1200.5,
  productionQuantityUnit: "kg",
  country: COUNTRY,
  region: "Alajuela",
  association: "Cooperativa Tierra de Sabores",
  documents: [
    { name: "Declaración Jurada", url: "https://example.org/declaracion" },
  ],
  origin: null,
  attributes: {},
  polygon: {
    type: "polygon",
    details: {
      center: { lng: -84.365, lat: 10.143 },
      parts: [{ exterior: RING, holes: [] }],
    },
    area: 67_100,
  },
};

const POINT_FARM: FarmData = {
  id: "F02",
  producer: "José Mora",
  producerId: "",
  cropType: "Cacao",
  productionPeriod: { start: "2024-12-01", end: "2024-12-01" },
  production: 300,
  productionQuantityUnit: "kg",
  country: COUNTRY,
  region: null,
  association: null,
  documents: [],
  origin: null,
  attributes: {},
  polygon: {
    type: "point",
    areaEstimated: false,
    details: { center: { lng: -84.1, lat: 10.1 }, radius: 89.2 },
    area: 25_000,
  },
};

// A small point: its area must survive the round trip as it is, since an upload
// takes a zero area as missing and gives the point the default 1 ha
const SMALL_POINT_FARM: FarmData = {
  id: "F03",
  producer: "Luisa Rojas",
  producerId: "",
  cropType: "Cacao",
  productionPeriod: { start: "2024-12-01", end: "2024-12-01" },
  production: 20,
  productionQuantityUnit: "kg",
  country: COUNTRY,
  region: null,
  association: null,
  documents: [],
  origin: null,
  attributes: {},
  polygon: {
    type: "point",
    areaEstimated: false,
    details: { center: { lng: -84.12, lat: 10.11 }, radius: 3.57 },
    area: 40,
  },
};

const FARMS = [POLYGON_FARM, POINT_FARM, SMALL_POINT_FARM];

// What uploading the export gives back for each farm
const UPLOADED = [
  {
    id: "F01",
    producerName: "Ana Pérez",
    productionDate: "2024-11-25",
    productionDateEnd: null,
    productionQuantity: 1200.5,
    productionQuantityUnit: "kg",
    region: "Alajuela",
    coordinatesFormat: "GeoJSON",
    geometryType: "Polygon",
    farmCoordinates: JSON.stringify([RING.map(({ lng, lat }) => [lng, lat])]),
    area: 6.71,
    cropType: "Café Arábica",
    association: "Cooperativa Tierra de Sabores",
    documents: [
      { name: "Declaración Jurada", url: "https://example.org/declaracion" },
    ],
  },
  {
    id: "F02",
    producerName: "José Mora",
    productionDate: "2024-12-01",
    productionDateEnd: null,
    productionQuantity: 300,
    productionQuantityUnit: "kg",
    region: null,
    coordinatesFormat: "GeoJSON",
    geometryType: "Point",
    farmCoordinates: "[-84.1,10.1]",
    area: 2.5,
    cropType: "Cacao",
    association: null,
    documents: [],
  },
  {
    id: "F03",
    producerName: "Luisa Rojas",
    productionDate: "2024-12-01",
    productionDateEnd: null,
    productionQuantity: 20,
    productionQuantityUnit: "kg",
    region: null,
    coordinatesFormat: "GeoJSON",
    geometryType: "Point",
    farmCoordinates: "[-84.12,10.11]",
    // 40 m², not rounded to 0 ha
    area: 0.004,
    cropType: "Cacao",
    association: null,
    documents: [],
  },
];

const OVERLAP: InconsistentPolygonData = {
  type: "overlap",
  farmIds: ["F01", "F02"],
  data: {
    area: 100,
    center: { lng: -84.2, lat: 10.12 },
    parts: [],
    percentage: 0.25,
    criticality: "MEDIUM",
  },
};

const LAYER = { id: 7, alias: "GFW", categoryId: "deforestation" } as MapData;
const FRONTIER_LAYER = {
  id: 8,
  alias: "UPRA",
  categoryId: "agricultural_frontier",
} as MapData;

// The percentages the exports write are labelled with the API's thresholds. The
// exports take their header rows from the translations, so a fetch is a failure.
// The global setup resets both after each test.
const fetchMock = vi.fn(async () => {
  throw new Error("The exports must not fetch the template");
});

beforeEach(() => {
  fetchMock.mockClear();
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
  vi.stubGlobal("fetch", fetchMock);
});

/** The export's sheet, written and read back as an .xlsx file. */
const writeAndRead = async (sheets: Record<string, SheetData>) => {
  const blob = await generateExcel(sheets);
  return XLSX.read(await blob.arrayBuffer(), { type: "array" });
};

/** The export uploaded as a farms file (the upload reads its first sheet). */
const upload = async (
  sheets: Record<string, SheetData>,
  locale: TestLocale,
  fields: UploadField[] = defaultUploadFields
) => {
  const blob = await generateExcel(sheets);
  const file = toFile(await blob.arrayBuffer(), "export.xlsx");
  const { t } = await createTestI18n(locale);
  return loadExcelFileFarmsData(file, t, locale, COUNTRY, { fields });
};

/** The default fields with `edit` applied to a copy. */
const fieldsWith = (edit: (fields: UploadField[]) => UploadField[]) =>
  edit([...defaultUploadFields]);

/** The default fields with `extra` inserted after the field `afterId`. */
const insertAfter = (afterId: string, ...extra: UploadField[]) =>
  fieldsWith((fields) => {
    const idx = fields.findIndex((field) => field.id === afterId);
    return [...fields.slice(0, idx + 1), ...extra, ...fields.slice(idx + 1)];
  });

const CERT_RFA = makeCustomField({ id: "cert_rfa", required: true });
const withCert = (farm: FarmData): FarmData => ({
  ...farm,
  attributes: { cert_rfa: "RA-123" },
});

const validationSheets = async (
  locale: TestLocale,
  fields: UploadField[] | null = defaultUploadFields,
  farms: FarmData[] = FARMS
) => {
  const { t } = await createTestI18n(locale);
  return buildPolygonValidationSheets(
    farms,
    farms,
    [OVERLAP],
    farms.map(({ id }) => ({ farmId: id, status: "VALID" as const })),
    t,
    locale,
    fields
  );
};

const layerSheets = async (
  locale: TestLocale,
  {
    fields = defaultUploadFields,
    farms = FARMS,
    comments = {},
  }: {
    fields?: UploadField[] | null;
    farms?: FarmData[];
    comments?: Record<string, string>;
  } = {}
) => {
  const { t } = await createTestI18n(locale);
  return buildLayerSheets(
    farms,
    [
      {
        mapId: FRONTIER_LAYER.id,
        version: 1,
        // The first farm 18% outside the frontier, the second without a result
        farmResults: [
          { farmId: FARMS[0].id, value: 0.82 },
          { farmId: FARMS[1].id, value: null },
        ],
      },
      {
        mapId: LAYER.id,
        version: 1,
        farmResults: FARMS.map(({ id }) => ({ farmId: id, value: 0.1 })),
      },
    ],
    [LAYER, FRONTIER_LAYER],
    [makeCategory({ thresholdPercentage: 2 }), makeFrontierCategory()],
    t,
    locale,
    fields,
    comments
  );
};

describe.each(LOCALES)("the %s upload template", (locale) => {
  it("has the columns the exports write, in their order", () => {
    const bytes = readTemplateFixture(locale);
    const workbook = XLSX.read(bytes, { type: "array" });
    const [, headers] = XLSX.utils.sheet_to_json<string[]>(
      workbook.Sheets[workbook.SheetNames[0]],
      { header: 1 }
    );
    expect(headers.filter(Boolean).map(getHeaderKey)).toEqual([
      ...TEMPLATE_COLUMNS,
    ]);
  });
});

describe.each(LOCALES)("the %s export header rows", (locale) => {
  it("equal the static template's rows 1 to 3 over its columns, without fetching", async () => {
    const { t } = await createTestI18n(locale);
    const workbook = XLSX.read(
      readTemplateFixture(locale),
      { type: "array" }
    );
    const normalize = (rows: unknown[][]) =>
      rows
        .slice(0, 3)
        .map((row) =>
          TEMPLATE_COLUMNS.map((_, idx) =>
            row[idx] == null ? "" : String(row[idx])
          )
        );
    const expected = normalize(
      XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[workbook.SheetNames[0]], {
        header: 1,
        blankrows: true,
      })
    );

    expect(
      normalize(
        exportTemplateRows(exportColumns(defaultUploadFields, t, locale), t, locale)
      )
    ).toEqual(expected);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("write the same farm rows with the default fields as without fields", async () => {
    const { t } = await createTestI18n(locale);
    const withDefaults = exportColumns(defaultUploadFields, t, locale);
    const without = exportColumns(null, t, locale);
    expect(exportTemplateRows(withDefaults, t, locale)).toEqual(
      exportTemplateRows(without, t, locale)
    );
    for (const farm of [POLYGON_FARM, POINT_FARM]) {
      expect(farmToTemplateRow(farm, withDefaults)).toEqual(
        farmToTemplateRow(farm, without)
      );
    }
  });

  it("are today's 19 columns when the fields could not be loaded", async () => {
    const { t } = await createTestI18n(locale);
    const columns = exportColumns(null, t, locale);
    expect(columns.map(({ key }) => key)).toEqual([...TEMPLATE_COLUMNS]);
  });
});

const VALIDATION_SHEETS = {
  es: { valid: "Polígonos válidos", inconsistent: "Polígonos inconsistentes" },
  en: { valid: "Valid polygons", inconsistent: "Inconsistent polygons" },
};

describe.each(LOCALES)("the %s Excel exports", (locale) => {
  it("names the validation sheets in the user's language", async () => {
    expect(Object.keys(await validationSheets(locale))).toEqual([
      VALIDATION_SHEETS[locale].valid,
      VALIDATION_SHEETS[locale].inconsistent,
    ]);
  });

  it("uploads the validation export again with the same farms", async () => {
    expect(await upload(await validationSheets(locale), locale)).toEqual({
      data: UPLOADED,
      errorMessages: [],
      rowProblems: UPLOADED.map(() => NO_ROW_PROBLEMS),
      rowsWithCoordinates: UPLOADED.length,
      fileErrors: [],
      rowNumbers: [4, 5, 6],
      notices: [],
    });
  });

  it("uploads a production range again as the start and the end", async () => {
    const { t } = await createTestI18n(locale);
    const farm = makeFarm({
      productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
    });
    const sheets = await buildPolygonValidationSheets(
      [farm],
      [farm],
      [],
      [{ farmId: farm.id, status: "VALID" as const }],
      t,
      locale,
      defaultUploadFields
    );
    const { data } = await upload(sheets, locale);
    expect(data[0]).toMatchObject({
      productionDate: "2024-01-01",
      productionDateEnd: "2024-06-30",
    });
  });

  it("uploads the deforestation export again with every farm", async () => {
    expect(await upload(await layerSheets(locale), locale)).toEqual({
      data: UPLOADED,
      errorMessages: [],
      rowProblems: UPLOADED.map(() => NO_ROW_PROBLEMS),
      rowsWithCoordinates: UPLOADED.length,
      fileErrors: [],
      rowNumbers: [4, 5, 6],
      notices: [],
    });
  });

  it("leaves the area cell empty for a point whose area was assumed", async () => {
    const { t } = await createTestI18n(locale);
    const columns = exportColumns(defaultUploadFields, t, locale);
    const assumed = makeFarm({
      polygon: {
        type: "point",
        area: 40000,
        areaEstimated: true,
        details: { center: { lat: 10.1, lng: -84.3 }, radius: 112.84 },
      },
    });
    const declared = makeFarm();
    const areaIndex = TEMPLATE_COLUMNS.indexOf("area");
    expect(areaIndex).toBeGreaterThanOrEqual(0);
    expect(farmToTemplateRow(assumed, columns)[areaIndex]).toBe("");
    expect(farmToTemplateRow(declared, columns)[areaIndex]).toBe(1);
  });

  it("writes each value under its header", async () => {
    const workbook = await writeAndRead(await validationSheets(locale));
    const [, headers, , firstFarm] = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[VALIDATION_SHEETS[locale].valid],
      { header: 1, defval: "" }
    );
    const column = (key: string) =>
      headers.findIndex((h) => getHeaderKey(String(h)) === key);

    expect(firstFarm[column("region")]).toBe("Alajuela");
    expect(firstFarm[column("coordinatesFormat")]).toBe("GeoJSON");
    expect(firstFarm[column("geometryType")]).toBe("Polygon");
    expect(firstFarm[column("productionQuantity")]).toBe(1200.5);
    expect(headers[TEMPLATE_COLUMNS.length]).toBe(
      "Resultado Validación\nValidation Result"
    );
    expect(firstFarm[TEMPLATE_COLUMNS.length]).toBe("VALID");
  });

  it("puts each layer's finding and result after the template's columns, by category", async () => {
    const sheets = await layerSheets(locale);
    const sheetName = { es: "Análisis territorial", en: "Territorial analysis" }[
      locale
    ];
    expect(Object.keys(sheets)).toEqual([sheetName]);
    const workbook = await writeAndRead(sheets);
    const [, headers, , firstFarm, secondFarm] = XLSX.utils.sheet_to_json<
      unknown[]
    >(workbook.Sheets[sheetName], { header: 1, defval: "" });
    const results = (row: unknown[]) => row.slice(TEMPLATE_COLUMNS.length);

    expect(results(headers)).toEqual(
      {
        es: [
          "Deforestación · GFW — % hallazgo",
          "Deforestación · GFW — Resultado",
          "Frontera agrícola · UPRA — % dentro de la capa",
          "Frontera agrícola · UPRA — Resultado",
        ],
        en: [
          "Deforestation · GFW — % finding",
          "Deforestation · GFW — Result",
          "Agricultural frontier · UPRA — % inside the layer",
          "Agricultural frontier · UPRA — Result",
        ],
      }[locale]
    );
    // The finding of an avoid layer and the part inside a required one are numbers in
    // percent, the same in both languages
    expect(results(firstFarm)).toEqual(
      {
        es: [10, "Con deforestación", 82, "Fuera de la frontera agrícola"],
        en: [10, "With deforestation", 82, "Outside the agricultural frontier"],
      }[locale]
    );
    const sheet = workbook.Sheets[sheetName];
    const findingCell = XLSX.utils.encode_cell({ r: 3, c: TEMPLATE_COLUMNS.length });
    expect(sheet[findingCell].t).toBe("n");
    // A null result is "No data" in both columns, and the farm stays
    expect(results(secondFarm).slice(2)).toEqual(
      { es: ["Sin dato", "Sin dato"], en: ["No data", "No data"] }[locale]
    );
  });

  it("ends the headers with Justification and each farm's row with its comment", async () => {
    const sheets = await layerSheets(locale, { comments: { [FARMS[0].id]: "Acta reservada" } });
    const [, headers, , first, second] = Object.values(sheets)[0].rows;
    expect(headers[headers.length - 1]).toBe({ es: "Justificación", en: "Justification" }[locale]);
    expect(first[first.length - 1]).toBe("Acta reservada");
    expect(second[second.length - 1]).toBe("");
    expect(first).toHaveLength(headers.length);
  });

  it("writes the same columns and rows as before when no farm has a comment", async () => {
    const plain = Object.values(await layerSheets(locale))[0].rows;
    const blank = Object.values(await layerSheets(locale, { comments: { OTHER: "x" } }))[0].rows;
    expect(blank).toEqual(plain);
    expect(plain[1]).toHaveLength(TEMPLATE_COLUMNS.length + 4);
  });

  it("adds no Justification column for a farm whose ID is an inherited property name", async () => {
    const { t } = await createTestI18n(locale);
    const farm = { ...FARMS[0], id: "constructor" };
    const farmResults = [{ farmId: "constructor", value: 0.1 }];
    const [, headers] = Object.values(
      await buildLayerSheets(
        [farm],
        [{ mapId: LAYER.id, version: 1, farmResults }],
        [LAYER],
        [makeCategory({ thresholdPercentage: 2 })],
        t,
        locale,
        defaultUploadFields,
        {}
      )
    )[0].rows;
    expect(headers).not.toContain({ es: "Justificación", en: "Justification" }[locale]);
  });

  it("uploads the export with comments again with every farm", async () => {
    const sheets = await layerSheets(locale, { comments: { [FARMS[0].id]: "Acta reservada" } });
    expect(await upload(sheets, locale)).toEqual({
      data: UPLOADED,
      errorMessages: [],
      rowProblems: UPLOADED.map(() => NO_ROW_PROBLEMS),
      rowsWithCoordinates: UPLOADED.length,
      fileErrors: [],
      rowNumbers: [4, 5, 6],
      notices: [],
    });
  });

  it("writes a farm smaller than the layer's pixel as not assessable, in both cells", async () => {
    const { t } = await createTestI18n(locale);
    const small = makeFarm({
      id: "SMALL",
      polygon: { ...makeFarm().polygon, area: 40 },
    });
    const sheets = await buildLayerSheets(
      [small],
      [makeMapResults(7, { SMALL: 0 })],
      [{ ...LAYER, pixelSize: 30 }],
      [makeCategory()],
      t,
      locale,
      defaultUploadFields
    );
    const [, , , row] = Object.values(sheets)[0].rows;
    const text = { es: "No evaluable a 30 m", en: "Not assessable at 30 m" }[locale];
    expect(row.slice(TEMPLATE_COLUMNS.length)).toEqual([text, text]);
  });

  it("keeps an analysed layer whose category is gone, with No data", async () => {
    const { t } = await createTestI18n(locale);
    // RUNAP's category was disabled after the analysis: it is no longer among
    // the country's categories, but the analysis still has its results.
    const runap = { id: 9, alias: "RUNAP", categoryId: "protected_areas" } as MapData;
    const sheets = await buildLayerSheets(
      FARMS,
      [
        {
          mapId: runap.id,
          version: 1,
          farmResults: FARMS.map(({ id }) => ({ farmId: id, value: 0.5 })),
        },
      ],
      [runap],
      [makeCategory()],
      t,
      locale,
      defaultUploadFields
    );
    const [, headers, , firstFarm] = Object.values(sheets)[0].rows;
    const noData = { es: "Sin dato", en: "No data" }[locale];
    expect(headers.slice(TEMPLATE_COLUMNS.length)).toEqual(
      {
        es: ["Sin categoría · RUNAP — % hallazgo", "Sin categoría · RUNAP — Resultado"],
        en: ["No category · RUNAP — % finding", "No category · RUNAP — Result"],
      }[locale]
    );
    expect(firstFarm.slice(TEMPLATE_COLUMNS.length)).toEqual([noData, noData]);
  });

  it("merges the overlap percentage in its own column", async () => {
    const sheet = (await validationSheets(locale))[
      VALIDATION_SHEETS[locale].inconsistent
    ];
    const percentageColumn = sheet.rows[1].indexOf(
      "Porcentaje de Traslape\nOverlap Percentage"
    );
    expect(sheet.merges).toEqual([
      { s: { r: 3, c: percentageColumn }, e: { r: 4, c: percentageColumn } },
    ]);
    expect(sheet.rows[3][percentageColumn]).toBe(sheet.rows[3].at(-1));
  });
});


describe.each(LOCALES)("the %s Excel export of holes and parts", (locale) => {
  const sheetsFor = async (farm: FarmData) => {
    const { t } = await createTestI18n(locale);
    return buildPolygonValidationSheets(
      [farm],
      [farm],
      [],
      [{ farmId: farm.id, status: "VALID" }],
      t,
      locale,
      defaultUploadFields
    );
  };

  it("writes a farm of several parts as a GeoJSON MultiPolygon, uploaded again", async () => {
    const farm = makeMultiPolygonFarm({ id: "F09" });
    const { data, errorMessages } = await upload(await sheetsFor(farm), locale);
    expect(errorMessages).toEqual([]);
    const [row] = data;
    expect(row.geometryType).toBe("MultiPolygon");
    expect(JSON.parse(row.farmCoordinates as string)).toEqual(
      farm.polygon.type === "polygon" &&
        farm.polygon.details?.parts.map((part) =>
          [part.exterior, ...part.holes].map((ring) =>
            ring.map(({ lng, lat }) => [lng, lat])
          )
        )
    );
  });

  it("reports a farm too large for an Excel cell instead of cutting it", async () => {
    // About 40,000 characters of coordinates
    const exterior = Array.from({ length: 1500 }, (_, i) => ({
      lng: -84.123456789 + i * 1e-6,
      lat: 10.123456789,
    }));
    const farm = makeMultiPolygonFarm({ id: "F10" });
    if (farm.polygon.type === "polygon" && farm.polygon.details) {
      farm.polygon.details.parts = [{ exterior, holes: [] }];
    }
    await expect(sheetsFor(farm)).rejects.toEqual(
      new FarmTooLargeForExcelError("F10")
    );
  });
});

describe.each(TIME_ZONES)("the production period of a template row in %s", (zone) => {
  inTimeZone(zone);

  let columns: ReturnType<typeof exportColumns>;
  beforeAll(async () => {
    const { t } = await createTestI18n("es");
    columns = exportColumns(defaultUploadFields, t, "es");
  });

  const cell = (farm: FarmData, column: (typeof TEMPLATE_COLUMNS)[number]) =>
    farmToTemplateRow(farm, columns)[TEMPLATE_COLUMNS.indexOf(column)];

  it("is the day in the start cell and an empty end cell for a single day", () => {
    const farm = makeFarm({
      productionPeriod: { start: "2025-01-15", end: "2025-01-15" },
    });
    expect(cell(farm, "productionDate")).toBe("2025-01-15");
    expect(cell(farm, "productionDateEnd")).toBe("");
  });

  it("is the start and the end in their cells for a range", () => {
    const farm = makeFarm({
      productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
    });
    expect(cell(farm, "productionDate")).toBe("2024-01-01");
    expect(cell(farm, "productionDateEnd")).toBe("2024-06-30");
  });
});

describe("a template row of a farm without production data", () => {
  it("has empty cells for the period, quantity, unit and crop", async () => {
    const { t } = await createTestI18n("es");
    const columns = exportColumns(defaultUploadFields, t, "es");
    const row = farmToTemplateRow(
      makeFarm({
        productionPeriod: null,
        production: null,
        productionQuantityUnit: null,
        cropType: null,
      }),
      columns
    );
    for (const column of [
      "productionDate",
      "productionDateEnd",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ] as const)
      expect(row[TEMPLATE_COLUMNS.indexOf(column)]).toBe("");
  });
});

describe.each(LOCALES)("the %s Excel exports by the country's fields", (locale) => {
  const sheetName = {
    validation: VALIDATION_SHEETS[locale].valid,
    layers: { es: "Análisis territorial", en: "Territorial analysis" }[locale],
  };
  const header = (key: string) => (row: unknown[]) =>
    row.findIndex((h) => getHeaderKey(String(h)) === key);
  const rowsOf = async (sheets: Record<string, SheetData>, name: string) => {
    const workbook = await writeAndRead(sheets);
    return XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], {
      header: 1,
      defval: "",
    });
  };

  it("uploads a required custom field again from both exports", async () => {
    const fields = insertAfter("producer", CERT_RFA);
    const farms = FARMS.map(withCert);
    for (const sheets of [
      await validationSheets(locale, fields, farms),
      await layerSheets(locale, { fields, farms }),
    ]) {
      const result = await upload(sheets, locale, fields);
      expect(result.errorMessages).toEqual([]);
      expect(result.fileErrors).toEqual([]);
      expect(result.data.map(({ attributes }) => attributes)).toEqual(
        farms.map(() => ({ cert_rfa: "RA-123" }))
      );
    }
  });

  it("writes an enabled custom field outside the report at its position", async () => {
    const lote = makeCustomField({
      id: "cert_rfa",
      inReport: false,
      label: { es: "Certificación RFA", en: "RFA certification" },
    });
    const fields = insertAfter("producer", lote);
    const [, headers, , firstFarm] = await rowsOf(
      await validationSheets(locale, fields, FARMS.map(withCert)),
      sheetName.validation
    );
    expect(headers[2]).toBe(lote.label[locale]);
    expect(firstFarm[2]).toBe("RA-123");
  });

  it("leaves a disabled builtin without a column", async () => {
    const fields = fieldsWith((all) =>
      all.map((field) =>
        field.id === "region" ? { ...field, enabled: false } : field
      )
    );
    const [, headers, , firstFarm] = await rowsOf(
      await validationSheets(locale, fields),
      sheetName.validation
    );
    expect(header("region")(headers)).toBe(-1);
    expect(firstFarm).toHaveLength(TEMPLATE_COLUMNS.length);
  });

  it("follows the country's order and labels", async () => {
    const fields = fieldsWith((all) => {
      const crop = all.find((field) => field.id === "cropType")!;
      const rest = all
        .filter((field) => field.id !== "cropType")
        .map((field) =>
          field.id === "association"
            ? { ...field, label: { es: "Cooperativa", en: "Cooperativa" } }
            : field
        );
      const idx = rest.findIndex((field) => field.id === "producer");
      return [...rest.slice(0, idx), crop, ...rest.slice(idx)];
    });
    const [, headers, , firstFarm] = await rowsOf(
      await validationSheets(locale, fields),
      sheetName.validation
    );
    const keys = headers.slice(0, 4).map((h) => getHeaderKey(String(h)));
    expect(keys).toEqual(["id", "cropType", "producerName", "productionDate"]);
    const association = headers.indexOf("Cooperativa");
    expect(association).toBeGreaterThanOrEqual(0);
    expect(firstFarm[association]).toBe("Cooperativa Tierra de Sabores");
  });

  it("exports the country's custom columns on the layer sheet too", async () => {
    const fields = insertAfter("producer", CERT_RFA);
    const [, headers, , firstFarm] = await rowsOf(
      await layerSheets(locale, { fields, farms: FARMS.map(withCert) }),
      sheetName.layers
    );
    expect(headers[2]).toBe(CERT_RFA.label[locale]);
    expect(firstFarm[2]).toBe("RA-123");
  });

  it("puts the comment after the country's columns and uploads the file again", async () => {
    const fields = insertAfter("producer", CERT_RFA);
    const farms = FARMS.map(withCert);
    const sheets = await layerSheets(locale, {
      fields,
      farms,
      comments: { [FARMS[0].id]: "Acta reservada" },
    });
    const [, headers, , firstFarm, secondFarm] = await rowsOf(sheets, sheetName.layers);
    // The country's columns (one more, the custom one), the 4 layer columns, the comment
    const templateWidth = TEMPLATE_COLUMNS.length + 1;
    expect(headers).toHaveLength(templateWidth + 4 + 1);
    expect(headers[2]).toBe(CERT_RFA.label[locale]);
    expect(headers.at(-1)).toBe({ es: "Justificación", en: "Justification" }[locale]);
    expect(firstFarm.at(-1)).toBe("Acta reservada");
    expect(secondFarm.at(-1)).toBe("");

    const result = await upload(sheets, locale, fields);
    expect(result.errorMessages).toEqual([]);
    expect(result.fileErrors).toEqual([]);
    // The comment is not read back as a field
    expect(result.data.map(({ attributes }) => attributes)).toEqual(
      farms.map(() => ({ cert_rfa: "RA-123" }))
    );
  });

  it("merges the overlap percentage after the template's columns with a custom field", async () => {
    const fields = insertAfter("producer", CERT_RFA);
    const sheets = await validationSheets(locale, fields, FARMS.map(withCert));
    const columns = TEMPLATE_COLUMNS.length + 1;
    const valid = sheets[VALIDATION_SHEETS[locale].valid];
    expect(valid.rows[1][columns]).toBe("Resultado Validación\nValidation Result");
    const inconsistent = sheets[VALIDATION_SHEETS[locale].inconsistent];
    expect(inconsistent.rows[1][columns + 1]).toBe(
      "Porcentaje de Traslape\nOverlap Percentage"
    );
    expect(inconsistent.merges).toEqual([
      { s: { r: 3, c: columns + 1 }, e: { r: 4, c: columns + 1 } },
    ]);
  });
});

describe("the validation export's own headers", () => {
  it("are the ones the field admin reserves", async () => {
    const { t } = await createTestI18n("es");
    const templateWidth = exportTemplateRows(
      exportColumns(defaultUploadFields, t, "es"),
      t,
      "es"
    )[1].length;
    const sheets = await validationSheets("es");
    const written = Object.values(sheets).flatMap(({ rows }) =>
      rows[1].slice(templateWidth).map((cell) => String(cell).split("\n"))
    );
    expect(written).toEqual(
      Object.values(geoReservedNames.validationExportHeaders)
    );
  });

  it("uploads again a field labelled almost like them with its value", async () => {
    const RESULTADO = makeCustomField({
      id: "resultado",
      label: { es: "Resultado", en: "Result" },
    });
    const fields = insertAfter("producer", RESULTADO);
    const farms = FARMS.map((farm) => ({
      ...farm,
      attributes: { resultado: "Aprobado" },
    }));
    const result = await upload(
      await validationSheets("es", fields, farms),
      "es",
      fields
    );
    expect(result.errorMessages).toEqual([]);
    expect(result.data.map(({ attributes }) => attributes)).toEqual(
      farms.map(() => ({ resultado: "Aprobado" }))
    );
  });
});

describe("a custom field labelled like the results comment", () => {
  // The key the field admin makes for «Justificaciones».
  const JUSTIFICACIONES = makeCustomField({
    id: "justificac",
    label: { es: "Justificaciones", en: "Justifications" },
  });

  it("uploads the Spanish export again with the field's value, not the comment", async () => {
    const fields = insertAfter("producer", JUSTIFICACIONES);
    const farms = FARMS.map((farm) => ({
      ...farm,
      attributes: { justificac: "Lote norte" },
    }));
    const sheets = await layerSheets("es", {
      fields,
      farms,
      comments: { [FARMS[0].id]: "Acta reservada" },
    });
    // The export does carry the comment, under the header the field's label equals
    expect(JSON.stringify(sheets["Análisis territorial"].rows)).toContain(
      "Acta reservada"
    );

    const result = await upload(sheets, "es", fields);
    expect(result.errorMessages).toEqual([]);
    expect(result.fileErrors).toEqual([]);
    expect(result.data.map(({ attributes }) => attributes)).toEqual(
      farms.map(() => ({ justificac: "Lote norte" }))
    );
  });
});

describe("number and date custom fields across languages", () => {
  const fields = insertAfter(
    "producer",
    makeCustomField({
      id: "peso",
      type: "number",
      label: { es: "Peso", en: "Weight" },
    }),
    makeCustomField({
      id: "fecha",
      type: "date",
      label: { es: "Fecha cert", en: "Cert date" },
    })
  );
  const farm = {
    ...POLYGON_FARM,
    attributes: { peso: 1234.5, fecha: "2024-03-15" },
  };

  it.each([
    ["es", "en"],
    ["en", "es"],
  ] as const)("round trip from %s to %s", async (from, to) => {
    const sheets = await validationSheets(from, fields, [farm, POINT_FARM]);
    const row = sheets[VALIDATION_SHEETS[from].valid].rows[3];
    expect(row[2]).toBe(1234.5);
    expect(row[3]).toBe("2024-03-15");
    const result = await upload(sheets, to, fields);
    expect(result.errorMessages).toEqual([]);
    expect(result.fileErrors).toEqual([]);
    expect(result.data[0].attributes).toEqual({
      peso: 1234.5,
      fecha: "2024-03-15",
    });
  });
});

const readStyled = async (sheet: SheetData) => {
  const blob = await generateExcel({ Sheet: sheet });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await blob.arrayBuffer());
  return workbook.worksheets[0];
};

const fillOf = (cell: ExcelJS.Cell) =>
  (cell.fill as ExcelJS.FillPattern | undefined)?.fgColor?.argb;

describe.each(LOCALES)("the %s Excel downloads' look", (locale) => {
  const columnOf = (sheet: SheetData, header: string) =>
    sheet.rows[1].findIndex((cell) => cell === header) + 1;

  it("styles rows 1 to 3 like the template, across the widest row", async () => {
    const data = Object.values(await layerSheets(locale))[0];
    const sheet = await readStyled(data);
    const width = data.rows[1].length;
    for (let col = 1; col <= width; col++) {
      expect(fillOf(sheet.getCell(1, col)), `row 1, column ${col}`).toBe(
        argb(MONBO_COLORS.blue)
      );
      expect(fillOf(sheet.getCell(2, col))).toBe(argb(MONBO_COLORS.blueTint));
      expect(sheet.getCell(2, col).font).toMatchObject({
        bold: true,
        color: { argb: argb(MONBO_COLORS.ink) },
      });
      expect(fillOf(sheet.getCell(3, col)), `row 3, column ${col}`).toBe(
        argb(MONBO_COLORS.pageBackground)
      );
    }
  });

  it("gives the 21st column and later the same width as the first", async () => {
    const headers = Array.from({ length: 27 }, (_, idx) => `Columna ${idx + 1}`);
    const sheet = await readStyled({ rows: [[], headers, []], merges: [] });
    for (let col = 1; col <= headers.length; col++) {
      expect(sheet.getColumn(col).width, `column ${col}`).toBe(37);
    }
  });

  it("keeps row 1 blue over the columns only a download has", async () => {
    const data = Object.values(
      await layerSheets(locale, { comments: { [FARMS[0].id]: "Acta" } })
    )[0];
    const sheet = await readStyled(data);
    const last = data.rows[1].length;
    for (let col = TEMPLATE_COLUMNS.length + 1; col <= last; col++) {
      expect(fillOf(sheet.getCell(1, col))).toBe(argb(MONBO_COLORS.blue));
    }
    const validation = (await validationSheets(locale))[
      VALIDATION_SHEETS[locale].inconsistent
    ];
    const styled = await readStyled(validation);
    for (let col = TEMPLATE_COLUMNS.length + 1; col <= validation.rows[1].length; col++) {
      expect(fillOf(styled.getCell(1, col))).toBe(argb(MONBO_COLORS.blue));
    }
  });

  it("borders each farm's row, up to the last farm and not below", async () => {
    const data = Object.values(await layerSheets(locale))[0];
    const sheet = await readStyled(data);
    const lastRow = data.rows.length;
    const line = { style: "thin", color: { argb: argb(MONBO_COLORS.fieldLine) } };
    for (let col = 1; col <= data.rows[1].length; col++) {
      expect(sheet.getCell(lastRow, col).border).toEqual({
        left: line,
        right: line,
        top: line,
        bottom: line,
      });
    }
    expect(sheet.getCell(lastRow + 1, 1).border ?? {}).toEqual({});
  });

  it("keeps the overlap percentage merged, with rows 1 to 3 styled", async () => {
    const data = (await validationSheets(locale))[
      VALIDATION_SHEETS[locale].inconsistent
    ];
    const sheet = await readStyled(data);
    const column = columnOf(data, "Porcentaje de Traslape\nOverlap Percentage");
    expect(sheet.getCell(4, column).isMerged).toBe(true);
    expect(sheet.getCell(5, column).isMerged).toBe(true);
    expect(fillOf(sheet.getCell(2, column))).toBe(argb(MONBO_COLORS.blueTint));
    expect(fillOf(sheet.getCell(1, column))).toBe(argb(MONBO_COLORS.blue));
  });
});
