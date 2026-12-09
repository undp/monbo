import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { readPublicFile, toFile } from "@/test/files";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { FarmData } from "@/interfaces/Farm";
import { InconsistentPolygonData } from "@/interfaces/PolygonValidation";
import { MapData } from "@/interfaces/LayerAnalysis";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import {
  SheetData,
  TEMPLATE_COLUMNS,
  generateExcel,
  getHeaderKey,
  getUploadFileTemplatePath,
  loadExcelFileFarmsData,
} from "./excel";
import {
  makeCategory,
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

// The exports fetch the template from public/files/, as the browser does. The
// percentages they write are labelled with the API's thresholds. The global setup
// resets both after each test.
beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
  vi.stubGlobal("fetch", async (url: string) => {
    const bytes = readPublicFile(url.replace(/^\//, ""));
    return { ok: true, arrayBuffer: async () => bytes.buffer };
  });
});

/** The export's sheet, written and read back as an .xlsx file. */
const writeAndRead = async (sheets: Record<string, SheetData>) => {
  const blob = await generateExcel(sheets);
  return XLSX.read(await blob.arrayBuffer(), { type: "array" });
};

/** The export uploaded as a farms file (the upload reads its first sheet). */
const upload = async (sheets: Record<string, SheetData>, locale: TestLocale) => {
  const blob = await generateExcel(sheets);
  const file = toFile(await blob.arrayBuffer(), "export.xlsx");
  const { t } = await createTestI18n(locale);
  return loadExcelFileFarmsData(file, t, locale, COUNTRY);
};

const validationSheets = async (locale: TestLocale) => {
  const { t } = await createTestI18n(locale);
  return buildPolygonValidationSheets(
    FARMS,
    FARMS,
    [OVERLAP],
    FARMS.map(({ id }) => ({ farmId: id, status: "VALID" as const })),
    t,
    locale
  );
};

const layerSheets = async (
  locale: TestLocale,
  comments: Record<string, string> = {}
) => {
  const { t } = await createTestI18n(locale);
  return buildLayerSheets(
    FARMS,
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
    comments
  );
};

describe.each(LOCALES)("the %s upload template", (locale) => {
  it("has the columns the exports write, in their order", () => {
    const bytes = readPublicFile(
      getUploadFileTemplatePath(locale).replace(/^\//, "")
    );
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
      locale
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
    });
  });

  it("leaves the area cell empty for a point whose area was assumed", () => {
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
    expect(farmToTemplateRow(assumed)[areaIndex]).toBe("");
    expect(farmToTemplateRow(declared)[areaIndex]).toBe(1);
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
          "Frontera agrícola · UPRA — % hallazgo",
          "Frontera agrícola · UPRA — Resultado",
        ],
        en: [
          "Deforestation · GFW — % finding",
          "Deforestation · GFW — Result",
          "Agricultural frontier · UPRA — % finding",
          "Agricultural frontier · UPRA — Result",
        ],
      }[locale]
    );
    // The finding is a number in percent, the same in both languages
    expect(results(firstFarm)).toEqual(
      {
        es: [10, "Con deforestación", 18, "Fuera de la frontera agrícola"],
        en: [10, "With deforestation", 18, "Outside the agricultural frontier"],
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

  it("ends the headers with Comment and each farm's row with its comment", async () => {
    const sheets = await layerSheets(locale, { [FARMS[0].id]: "Acta reservada" });
    const [, headers, , first, second] = Object.values(sheets)[0].rows;
    expect(headers[headers.length - 1]).toBe({ es: "Comentario", en: "Comment" }[locale]);
    expect(first[first.length - 1]).toBe("Acta reservada");
    expect(second[second.length - 1]).toBe("");
    expect(first).toHaveLength(headers.length);
  });

  it("writes the same columns and rows as before when no farm has a comment", async () => {
    const plain = Object.values(await layerSheets(locale))[0].rows;
    const blank = Object.values(await layerSheets(locale, { OTHER: "x" }))[0].rows;
    expect(blank).toEqual(plain);
    expect(plain[1]).toHaveLength(TEMPLATE_COLUMNS.length + 4);
  });

  it("adds no Comment column for a farm whose ID is an inherited property name", async () => {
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
        {}
      )
    )[0].rows;
    expect(headers).not.toContain({ es: "Comentario", en: "Comment" }[locale]);
  });

  it("uploads the export with comments again with every farm", async () => {
    const sheets = await layerSheets(locale, { [FARMS[0].id]: "Acta reservada" });
    expect(await upload(sheets, locale)).toEqual({
      data: UPLOADED,
      errorMessages: [],
      rowProblems: UPLOADED.map(() => NO_ROW_PROBLEMS),
      rowsWithCoordinates: UPLOADED.length,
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
      locale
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
      locale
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
      locale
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

  const cell = (farm: FarmData, column: (typeof TEMPLATE_COLUMNS)[number]) =>
    farmToTemplateRow(farm)[TEMPLATE_COLUMNS.indexOf(column)];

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
