import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { GeoImportRequestError, importGeoFile } from "@/api/farms";
import type { ImportedFeature, ImportedFile } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { makeCustomField, makeFarm } from "@/test/factories";
import { readTemplateFixture, toFile } from "@/test/files";
import { createTestI18n } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { loadExcelFileFarmsData } from "./excel";
import {
  GeoSource,
  ManualSource,
  UploadSource,
  attachExcel,
  canAttachExcel,
  collectUpload,
  detachExcel,
  isMissingData,
  isReadForCountry,
  isUploadable,
  newSourceKey,
  readFileSource,
  readGeoFileWithExcel,
  rereadSources,
  rowCounts,
  rowMark,
  rowState,
  sourceErrors,
  sourceListedRows,
  sourceMissing,
  sourceNotices,
  sourceProblem,
  sourceProblemLines,
  sourceRows,
  uploadSummary,
  uploadSummaryText,
  withoutFarmRow,
  withoutRow,
} from "./uploadSources";

vi.mock("@/api/farms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/farms")>()),
  importGeoFile: vi.fn(),
}));

const POLYGON_WKT =
  "POLYGON ((-84.023 9.8783, -84.0201 9.879, -84.0195 9.8761, -84.023 9.8783))";
const GEOJSON_POLYGON =
  "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]";

// A template row (the columns of row 2) with the given ID and coordinate cells.
const templateRow = (id: string | null, coordinates: (string | null)[]) => [
  id,
  "Ana Pérez",
  new Date(2024, 10, 25),
  null,
  48.5,
  "kg",
  "Alajuela",
  ...coordinates,
  6.71,
  "Café",
];

const excel = (rows: unknown[][], name = "datos.xlsx", countries?: string[]) => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  XLSX.utils.sheet_add_aoa(sheet, rows, { origin: "A4", cellDates: true });
  if (countries) {
    // An older template's country column, after the template's 12 columns
    XLSX.utils.sheet_add_aoa(sheet, [["País"]], { origin: "M2" });
    XLSX.utils.sheet_add_aoa(
      sheet,
      countries.map((country) => [country]),
      { origin: "M4" }
    );
  }
  return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), name);
};

// The same, with its first farm on row 3, the template's example row
const excelWithFarmOnRowThree = (rows: unknown[][]) => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  XLSX.utils.sheet_add_aoa(sheet, rows, { origin: "A3", cellDates: true });
  return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), "datos.xlsx");
};

const ROW_THREE_NOTICE =
  "La fila 3 es la del ejemplo y no se lee. Si es una parcela, muévela a la fila 4 o más abajo.";

const feature = (
  position: number,
  properties: ImportedFeature["properties"]
): ImportedFeature => ({
  position,
  properties,
  geometryType: "Polygon",
  farmCoordinates: POLYGON_WKT,
  errors: [],
});

const COMPLETE = {
  producerName: "María Muñoz",
  productionDate: "2025-03-15",
  productionQuantity: 1200,
  productionQuantityUnit: "kg",
  cropType: "Café",
};

const geoFile = (name: string, imported: ImportedFile) => {
  vi.mocked(importGeoFile).mockResolvedValueOnce(imported);
  return toFile(new Uint8Array([1]), name);
};

const manual = (id: string | null): ManualSource => ({
  kind: "manual",
  key: newSourceKey(),
  row: {
    id,
    ...COMPLETE,
    coordinatesFormat: "GeoJSON",
    geometryType: "Polygon",
    farmCoordinates: GEOJSON_POLYGON,
    documents: [],
  },
  readWith: null,
  problems: NO_ROW_PROBLEMS,
});

const context = async (selectedCountry = "CR") => ({
  ...(await createTestI18n("es")),
  language: "es",
  selectedCountry,
  fields: defaultUploadFields,
});

// CO requires a custom field that the default template doesn't have a column for
const RFA_FIELDS: UploadField[] = [
  ...defaultUploadFields,
  {
    kind: "custom",
    id: "rfa",
    type: "text",
    label: { es: "Certificación RFA", en: "RFA certification" },
    enabled: true,
    required: true,
    inReport: true,
    example: null,
  },
];

beforeEach(() => {
  vi.mocked(importGeoFile).mockReset();
});

describe("readFileSource", () => {
  it("lists an Excel missing a required column with that one error, and can't upload it", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])]),
      { ...(await context()), fields: RFA_FIELDS }
    );

    expect(sourceErrors(source)).toEqual([
      "Falta la columna obligatoria «Certificación RFA».",
    ]);
    expect(isUploadable(source)).toBe(false);
  });

  it("keeps only the without-coordinates message for an Excel without coordinates", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", [null, null, null])]),
      { ...(await context()), fields: RFA_FIELDS }
    );

    expect(sourceErrors(source)).toEqual(["datos.xlsx no tiene coordenadas"]);
  });

  it("reads the Excel template with its coordinates, as always", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])]),
      await context()
    );

    expect(source.kind).toBe("excel");
    expect(sourceErrors(source)).toEqual([]);
    expect(sourceRows(source)).toMatchObject([
      { id: "F01", coordinatesFormat: "GeoJSON", farmCoordinates: GEOJSON_POLYGON },
    ]);
    expect(importGeoFile).not.toHaveBeenCalled();
  });

  it("explains that an Excel without coordinates is joined to a geo file", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", [null, null, null])]),
      await context()
    );

    expect(sourceErrors(source)).toEqual(["datos.xlsx no tiene coordenadas"]);
    expect(isUploadable(source)).toBe(false);
  });

  it("reads a geo file's farms from its attributes", async () => {
    const source = await readFileSource(
      geoFile("fincas.geojson", {
        format: "geojson",
        features: [feature(1, { id: "F-1", ...COMPLETE })],
      }),
      await context()
    );

    expect(source.kind).toBe("geo");
    expect(isUploadable(source)).toBe(true);
    expect(sourceRows(source)).toMatchObject([
      { id: "F-1", producerName: "María Muñoz", farmCoordinates: POLYGON_WKT },
    ]);
  });

  it("lists a geo file without the farms' data, and lets an Excel be attached", async () => {
    const source = await readFileSource(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" })],
      }),
      await context()
    );

    expect(isUploadable(source)).toBe(false);
    expect(sourceErrors(source)[0]).toBe(
      "Falta dato obligatorio (producerName / PRODUCTOR) en el elemento 1 (ID F-1)"
    );
    expect(canAttachExcel(source)).toBe(true);
  });

  it("says why the API rejected a geo file", async () => {
    vi.mocked(importGeoFile).mockRejectedValueOnce(
      new GeoImportRequestError({
        code: "missing_prj",
        message: "No .prj",
        params: { layer: "fincas.shp" },
      })
    );
    const source = await readFileSource(
      toFile(new Uint8Array([1]), "fincas.zip"),
      await context()
    );

    expect(sourceErrors(source)).toEqual([
      "Al Shapefile fincas.shp le falta su archivo .prj, que indica el sistema de coordenadas. Inclúyelo en el .zip",
    ]);
    expect(canAttachExcel(source)).toBe(false);
  });
});

describe("attachExcel", () => {
  it("joins the Excel to the geo file by ID, with its coordinate columns empty", async () => {
    const ctx = await context();
    const source = await readFileSource(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
      }),
      ctx
    );
    if (!canAttachExcel(source)) throw new Error("expected a geo source");

    const joined = await attachExcel(
      source,
      excel([
        templateRow("F-2", [null, "Point", null]),
        templateRow("F-1", [null, null, null]),
      ]),
      ctx
    );

    expect(sourceErrors(joined)).toEqual([]);
    expect(sourceRows(joined)).toMatchObject([
      { id: "F-2", geometryType: "Polygon", farmCoordinates: POLYGON_WKT },
      { id: "F-1", farmCoordinates: POLYGON_WKT },
    ]);
    // Removing the Excel goes back to the attributes, which lack the data
    expect(isUploadable(detachExcel(joined))).toBe(false);
  });

  it("rejects an Excel missing a required column of the country's fields", async () => {
    const ctx = { ...(await context()), fields: RFA_FIELDS };
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      ctx
    );

    expect(sourceErrors(source)).toEqual([
      "Falta la columna obligatoria «Certificación RFA».",
    ]);
    expect(isUploadable(source)).toBe(false);
  });

  it("rejects an Excel with coordinates: the geo file places the farms", async () => {
    const ctx = await context();
    const drop = () =>
      readGeoFileWithExcel(
        geoFile("poligonos.kmz", {
          format: "kmz",
          features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
        }),
        excel([
          templateRow("F-1", ["WKT", "Polygon", POLYGON_WKT]),
          templateRow("F-2", [null, null, null]),
        ]),
        ctx
      );

    const source = await drop();
    expect(sourceErrors(source)).toEqual([
      "Este Excel tiene coordenadas en 1 fila. Junto a un archivo geográfico, la ubicación de cada parcela sale del archivo: usa la plantilla de «Archivo geográfico + Excel», que no tiene coordenadas, o borra las del Excel. Si las coordenadas correctas son las del Excel, súbelo solo en «Plantilla Excel».",
    ]);
    expect(sourceRows(source)).toEqual([]);
    expect(isUploadable(source)).toBe(false);
    // The geo file stays listed: its Excel can be removed and another attached
    expect(canAttachExcel(source)).toBe(true);
  });

  it("warns that a farm on row 3 isn't read, in the Excel joined to a geo file", async () => {
    const ctx = await context();
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
      }),
      excelWithFarmOnRowThree([
        templateRow("F-1", [null, null, null]),
        templateRow("F-2", [null, null, null]),
      ]),
      ctx
    );

    expect(sourceNotices(source)).toEqual([ROW_THREE_NOTICE]);
    // Only row 4 was read: F-1, on row 3, has no row in the Excel
    expect(sourceErrors(source)).toEqual([
      "El elemento 1 (ID F-1) no tiene fila en el Excel",
    ]);
  });

  it("warns about row 3 also when the Excel is rejected for its coordinates", async () => {
    const ctx = await context();
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
      }),
      excelWithFarmOnRowThree([
        templateRow("F-1", [null, null, null]),
        templateRow("F-2", ["WKT", "Polygon", POLYGON_WKT]),
      ]),
      ctx
    );

    expect(sourceErrors(source)).toHaveLength(1);
    expect(sourceRows(source)).toEqual([]);
    expect(sourceNotices(source)).toEqual([ROW_THREE_NOTICE]);
  });

  it("has no notice when the geo file's Excel row 3 is the example", async () => {
    const ctx = await context();
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      ctx
    );

    expect(sourceNotices(source)).toEqual([]);
  });

  it("reports the IDs that don't match", async () => {
    const ctx = await context();
    const source = await readFileSource(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-005" })],
      }),
      ctx
    );
    if (!canAttachExcel(source)) throw new Error("expected a geo source");

    const joined = await attachExcel(
      source,
      excel([templateRow("F-050", [null, null, null])]),
      ctx
    );

    expect(sourceErrors(joined)).toEqual([
      "La fila 4 del Excel (ID F-050) no tiene geometría en el archivo geográfico",
      "El elemento 1 (ID F-005) no tiene fila en el Excel",
    ]);
  });
});

describe("collectUpload", () => {
  it("sends every source's farms together, in list order", async () => {
    const ctx = await context();
    const file = await readFileSource(
      excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])]),
      ctx
    );

    const { rows, errorMessages } = collectUpload(
      [file, manual("M-1"), manual(null)],
      ctx.t
    );

    expect(errorMessages).toEqual([]);
    expect(rows.map((row) => row.id)).toEqual(["F01", "M-1", null]);
  });

  it("tags each farm with its origin, for /farms/parse to echo", async () => {
    const ctx = await context();
    const file = await readFileSource(
      excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])], "lote.xlsx"),
      ctx
    );
    const joined = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      ctx
    );
    const geo = await readFileSource(
      geoFile("fincas.geojson", {
        format: "geojson",
        features: [feature(1, { id: "G-1", ...COMPLETE })],
      }),
      ctx
    );

    const { rows } = collectUpload([file, joined, geo, manual("M-1")], ctx.t);

    expect(rows.map((row) => row.origin)).toEqual([
      { method: "excel", fileName: "lote.xlsx" },
      { method: "geoFileWithExcel", fileName: "poligonos.kmz" },
      { method: "geoFile", fileName: "fincas.geojson" },
      { method: "manual", fileName: null },
    ]);
  });

  it("leaves out the farms deleted from the list", async () => {
    const ctx = await context();
    const file = await readFileSource(
      excel([
        templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON]),
        templateRow("F02", ["GeoJSON", "Polygon", GEOJSON_POLYGON]),
      ]),
      ctx
    );

    const { rows } = collectUpload([withoutRow(file, 0)!], ctx.t);

    expect(rows.map((row) => row.id)).toEqual(["F02"]);
  });
  it("names both sources of a duplicated ID", async () => {
    const ctx = await context();
    const file = await readFileSource(
      excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])]),
      ctx
    );

    const { rows, errorMessages } = collectUpload([file, manual("F01")], ctx.t);

    expect(rows).toEqual([]);
    expect(errorMessages).toEqual([
      "El ID F01 está en más de una fuente (datos.xlsx, Parcela F01 (agregada manualmente)): quita o corrige una de ellas.",
    ]);
  });

  it("finds a duplicated ID when the same file is dropped twice", async () => {
    const ctx = await context();
    const drop = () =>
      readFileSource(
        excel([templateRow("F01", ["GeoJSON", "Polygon", GEOJSON_POLYGON])]),
        ctx
      );

    const { errorMessages } = collectUpload([await drop(), await drop()], ctx.t);

    expect(errorMessages).toEqual([
      "El ID F01 está en más de una fuente (datos.xlsx, datos.xlsx): quita o corrige una de ellas.",
    ]);
  });

  it("names the source of each error", async () => {
    const ctx = await context();
    const file = await readFileSource(
      excel([templateRow("F01", [null, null, null])], "sin_coordenadas.xlsx"),
      ctx
    );

    const { errorMessages } = collectUpload([file], ctx.t);

    expect(errorMessages[0]).toMatch(
      /^sin_coordenadas\.xlsx: sin_coordenadas\.xlsx no tiene coordenadas$/
    );
  });
});

describe("sourceProblem", () => {
  it("says which data a geo file misses and how to bring it", async () => {
    const ctx = await context();
    const source = await readFileSource(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
      }),
      ctx
    );

    expect(sourceProblem(source, ctx.t, "es")).toBe(
      "Faltan datos en 2 elementos (nombre productor, fecha producción, cantidad producción, unidad cantidad producción, tipo de cultivo): elemento 1 (ID F-1); elemento 2 (ID F-2). Adjunta el Excel de producción con sus IDs, o agrega esos atributos al archivo."
    );
  });

  it("says how many IDs don't match, and the rule", async () => {
    const ctx = await context();
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-005" })],
      }),
      excel([templateRow("F-050", [null, null, null])]),
      ctx
    );

    expect(sourceProblem(source, ctx.t, "es")).toBe(
      "2 IDs no coinciden entre los polígonos y el Excel: el ID de cada polígono (en un KML, su nombre) debe ser el ID de su fila."
    );
  });

  it("is the first error otherwise, and nothing for a source that uploads", async () => {
    const ctx = await context();
    expect(sourceProblem(manual("M-1"), ctx.t, "es")).toBeNull();
  });
});

describe("uploadSummary", () => {
  it("counts the uploadable farms by kind, and the sources with problems", async () => {
    const ctx = await context();
    const point: ManualSource = {
      ...manual("M-2"),
      row: { ...manual("M-2").row, geometryType: "Point", farmCoordinates: "[-84,10]" },
    };
    const missing = await readFileSource(
      geoFile("poligonos.kmz", { format: "kmz", features: [feature(1, { Name: "F-1" })] }),
      ctx
    );
    const sources: UploadSource[] = [manual("M-1"), point, missing];

    const summary = uploadSummary(sources);

    expect(summary).toEqual({ farms: 2, polygons: 1, points: 1, sourcesWithProblems: 1 });
    expect(uploadSummaryText(summary, ctx.t)).toBe(
      "2 parcelas: 1 polígono y 1 punto · 1 fuente con problemas"
    );
    const { t: en } = await createTestI18n("en");
    expect(
      uploadSummaryText({ farms: 10, polygons: 9, points: 1, sourcesWithProblems: 1 }, en)
    ).toBe("10 farms: 9 polygons and 1 point · 1 source with problems");
    expect(
      uploadSummaryText({ farms: 5, polygons: 5, points: 0, sourcesWithProblems: 0 }, ctx.t)
    ).toBe("5 parcelas: 5 polígonos");
  });
});

describe("an Excel that can't be read", () => {
  const UNREADABLE =
    "No se pudo leer el archivo. Revisa que sea un Excel (.xlsx o .xls) válido y sin contraseña";
  const EMPTY = "El archivo está vacío";
  const EMPTY_FIRST_SHEET =
    "La primera hoja está vacía. Pon tus parcelas en la primera hoja del Excel";
  const damaged = () => {
    const bytes = readTemplateFixture("es");
    return toFile(bytes.slice(0, bytes.length / 2), "datos.xlsx");
  };
  const sheetsOf = (...sheets: unknown[][][]) => {
    const workbook = XLSX.utils.book_new();
    sheets.forEach((rows, index) =>
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet(rows),
        `Hoja${index + 1}`
      )
    );
    return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), "datos.xlsx");
  };
  const sheetOf = (rows: unknown[][]) => sheetsOf(rows);
  const onSecondSheet = () => sheetsOf([[" "]], [["Mis parcelas"], ["ID"], [], ["F-1"]]);
  const placemark = () =>
    geoFile("poligonos.kmz", {
      format: "kmz",
      features: [feature(1, { Name: "F-1" })],
    });

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(console.error).mockRestore();
  });

  it.each([
    ["damaged", damaged, UNREADABLE],
    ["blank", () => sheetOf([]), EMPTY],
    ["blank but for spaces", () => sheetOf([[" ", ""], [null, "  "], [], ["", " "]]), EMPTY],
    ["of 0 bytes", () => toFile(new Uint8Array(), "datos.xlsx"), EMPTY],
    ["with every sheet blank", () => sheetsOf([], [[" "]]), EMPTY],
    ["with its data on the second sheet", onSecondSheet, EMPTY_FIRST_SHEET],
  ])("lists a file %s with its error", async (_, file, error) => {
    const ctx = await context();
    const source = await readFileSource(file(), ctx);

    expect(source).toMatchObject({ kind: "excel", withoutCoordinates: false });
    expect(sourceProblemLines(source)).toEqual([{ text: error, template: null }]);
    expect(sourceRows(source)).toEqual([]);
    expect(isUploadable(source)).toBe(false);

    const [reread] = await rereadSources([source], { ...ctx, selectedCountry: "CO" });
    expect(sourceErrors(reread)).toEqual([error]);
  });

  it("uses the English texts", async () => {
    const ctx = { ...(await context()), ...(await createTestI18n("en")), language: "en" };
    expect(sourceErrors(await readFileSource(damaged(), ctx))).toEqual([
      "The file could not be read. Check that it is a valid Excel (.xlsx or .xls) without a password",
    ]);
    expect(sourceErrors(await readFileSource(sheetOf([]), ctx))).toEqual(["The file is empty"]);
    expect(sourceErrors(await readFileSource(onSecondSheet(), ctx))).toEqual([
      "The first sheet is empty. Put your farms in the Excel's first sheet",
    ]);
  });

  it.each([
    ["damaged", damaged, UNREADABLE],
    ["blank", () => sheetOf([]), EMPTY],
    ["misplaced", onSecondSheet, EMPTY_FIRST_SHEET],
  ])("rejects a %s Excel joined to a geo file, and takes a valid one after", async (_, file, error) => {
    const ctx = await context();
    const source = await readGeoFileWithExcel(placemark(), file(), ctx);
    expect(sourceProblemLines(source)).toEqual([{ text: error, template: null }]);
    expect(isUploadable(source)).toBe(false);
    expect(source.geoFile?.features).toHaveLength(1);

    const joined = await attachExcel(
      source,
      excel([templateRow("F-1", [null, null, null])]),
      ctx
    );
    expect(sourceErrors(joined)).toEqual([]);
    expect(isUploadable(joined)).toBe(true);
  });

  it("doesn't call the template with only its header rows empty", async () => {
    const source = await readFileSource(excel([]), await context());
    expect(sourceErrors(source)).toEqual([]);
  });

  it("reports the missing columns of a sheet with only a title", async () => {
    const source = await readFileSource(sheetOf([["Mis parcelas"]]), await context());
    expect(sourceErrors(source)).toContain("Falta la columna obligatoria «Tipo de cultivo».");
    expect(sourceErrors(source)).not.toContain(EMPTY);
  });
});

describe("rereadSources", () => {
  const OTHER_COUNTRY =
    "Este archivo tiene parcelas en Colombia. Monbo analiza un país a la vez: sube solo las parcelas de Costa Rica, o elige otro país.";

  it("checks a geo file's country against the new selected country", async () => {
    const source = await readFileSource(
      geoFile("fincas.geojson", {
        format: "geojson",
        features: [feature(1, { id: "F-1", ProducerCountry: "CO", ...COMPLETE })],
      }),
      await context("CO")
    );
    expect(isUploadable(source)).toBe(true);

    const [inCostaRica] = await rereadSources([source], await context("CR"));
    expect(inCostaRica.key).toBe(source.key);
    expect(isReadForCountry(source, "CR", defaultUploadFields)).toBe(false);
    expect(isReadForCountry(inCostaRica, "CR", defaultUploadFields)).toBe(true);
    expect(isUploadable(inCostaRica)).toBe(false);
    expect(sourceErrors(inCostaRica)).toEqual([OTHER_COUNTRY]);
    // Without calling the API again
    expect(importGeoFile).toHaveBeenCalledTimes(1);

    const [backInColombia] = await rereadSources([inCostaRica], await context("CO"));
    expect(isUploadable(backInColombia)).toBe(true);
  });

  it("checks a joined geo file's country again, keeping its Excel", async () => {
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1", PAIS: "CO" })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      await context("CO")
    );
    expect(isUploadable(source)).toBe(true);

    const [reread] = await rereadSources([source], await context("CR"));
    expect(isUploadable(reread)).toBe(false);
    expect(sourceErrors(reread)).toEqual([OTHER_COUNTRY]);
    expect(canAttachExcel(reread) && reread.excel?.name).toBe("datos.xlsx");
  });

  it("keeps rejected files as they are and checks drawn farms against the fields", async () => {
    vi.mocked(importGeoFile).mockRejectedValueOnce(new Error("down"));
    const rejected = await readFileSource(
      toFile(new Uint8Array([1]), "fincas.zip"),
      await context("CO")
    );
    const drawn = manual("F-9");

    const reread = await rereadSources([rejected, drawn], await context("CR"));
    // The rejected file is only marked as checked for the new country
    expect(reread).toEqual([
      { ...rejected, readFor: "CR" },
      { ...drawn, readWith: defaultUploadFields },
    ]);
    expect(importGeoFile).toHaveBeenCalledTimes(1);
  });
});

describe("a drawn farm checked again when the fields change", () => {
  const withoutCrop = (): ManualSource => {
    const drawn = manual("M-1");
    return { ...drawn, row: { ...drawn.row, cropType: null } };
  };
  const optionalCrop = defaultUploadFields.map((field) =>
    field.id === "cropType" ? { ...field, required: false } : field
  );
  const MISSING_CROP =
    "Falta «Tipo de cultivo» en esta parcela dibujada. Edítala para completarlo.";

  it("is read only with the fields it was checked with, and while they load", () => {
    const checked = { ...manual("M-1"), readWith: defaultUploadFields };
    expect(isReadForCountry(checked, "CR", defaultUploadFields)).toBe(true);
    expect(isReadForCountry(checked, "CR", optionalCrop)).toBe(false);
    expect(isReadForCountry(checked, "CR", optionalCrop, true)).toBe(true);
    // A drawn farm has no country
    expect(isReadForCountry(checked, "CO", defaultUploadFields)).toBe(true);
  });

  it("gets one problem when the new fields require what it lacks", async () => {
    const [checked] = await rereadSources([withoutCrop()], await context());

    expect(checked).toMatchObject({
      readWith: defaultUploadFields,
      problems: { otherCountry: null, missing: ["cropType"], errors: [MISSING_CROP] },
    });
    expect(sourceErrors(checked)).toEqual([MISSING_CROP]);
    expect(isUploadable(checked)).toBe(false);
    expect(rowMark(checked, 0)).toEqual({ messages: [MISSING_CROP], tone: "warn" });
    expect(sourceListedRows(checked)[0].row).toEqual(withoutCrop().row);
  });

  it("gets no problem when the new fields don't require it", async () => {
    const [checked] = await rereadSources([withoutCrop()], {
      ...(await context()),
      fields: optionalCrop,
    });

    expect(checked).toMatchObject({ readWith: optionalCrop, problems: NO_ROW_PROBLEMS });
    expect(isUploadable(checked)).toBe(true);
    expect(rowMark(checked, 0)).toBeNull();
  });

  it("names a custom required field by its label", async () => {
    const fields = [
      ...optionalCrop,
      makeCustomField({ id: "cert_rfa", required: true }),
    ];
    const [checked] = await rereadSources([manual("M-1")], {
      ...(await context()),
      fields,
    });

    expect(sourceErrors(checked)).toEqual([
      "Falta «Certificación RFA» en esta parcela dibujada. Edítala para completarlo.",
    ]);
  });

  it("leaves a complete farm with no problem and a point without area flagged", async () => {
    const point: ManualSource = {
      ...manual("P-1"),
      row: { ...manual("P-1").row, geometryType: "Point", area: null },
    };
    const [complete, flagged] = await rereadSources(
      [manual("M-1"), point],
      await context()
    );

    expect(complete).toMatchObject({ problems: NO_ROW_PROBLEMS });
    expect(flagged).toMatchObject({ problems: { missing: ["area"] } });
  });
});

describe("withoutFarmRow", () => {
  const list = async () => {
    const file = await readFileSource(
      excel([
        templateRow("F1", [null, null, null]),
        templateRow("F2", [null, null, null]),
        templateRow("F3", [null, null, null]),
      ]),
      await context("CO")
    );
    return [file, manual("F4")];
  };
  const farms = (...ids: string[]) => ids.map((id) => makeFarm({ id }));

  it("removes the row of a farm in a file, found by its position", async () => {
    const [file, drawn] = await list();

    const left = withoutFarmRow([file, drawn], farms("F1", "F2", "F3", "F4"), "F2")!;

    expect(left).toHaveLength(2);
    expect(left[0]).toMatchObject({ key: file.key, removedRows: [1] });
    expect(left[1]).toBe(drawn);
  });

  it("drops a manual farm's source", async () => {
    const [file, drawn] = await list();

    expect(
      withoutFarmRow([file, drawn], farms("F1", "F2", "F3", "F4"), "F4")
    ).toEqual([file]);
  });

  it("doesn't line up when the farms are not the list's rows", async () => {
    const [file, drawn] = await list();

    expect(withoutFarmRow([file, drawn], farms("F1", "F2", "F3"), "F2")).toBeNull();
  });

  it("doesn't line up when the row at its position names another farm", async () => {
    const [file, drawn] = await list();

    expect(
      withoutFarmRow([file, drawn], farms("F1", "X2", "F3", "F4"), "X2")
    ).toBeNull();
  });

  it("doesn't line up for a farm that isn't loaded", async () => {
    const [file, drawn] = await list();

    expect(
      withoutFarmRow([file, drawn], farms("F1", "F2", "F3", "F4"), "F9")
    ).toBeNull();
  });
});

describe("withoutRow", () => {
  const threeFarms = async (selectedCountry = "CR") =>
    readFileSource(
      geoFile("fincas.geojson", {
        format: "geojson",
        features: [1, 2, 3].map((n) =>
          feature(n, { id: `G-${n}`, ProducerCountry: "CO", ...COMPLETE })
        ),
      }),
      await context(selectedCountry)
    );

  it("removes one farm and keeps the others with their positions", async () => {
    const source = withoutRow(await threeFarms("CO"), 1)!;

    expect(sourceListedRows(source).map(({ row, index }) => [row.id, index])).toEqual([
      ["G-1", 0],
      ["G-3", 2],
    ]);
    expect(uploadSummary([source]).farms).toBe(2);
  });

  it("keeps the deleted farm out when the file is read for another country", async () => {
    const source = withoutRow(await threeFarms("CO"), 0)!;

    const [inCostaRica] = await rereadSources([source], await context("CR"));
    const [backInColombia] = await rereadSources([inCostaRica], await context("CO"));

    expect(sourceRows(backInColombia).map((row) => row.id)).toEqual(["G-2", "G-3"]);
  });

  it("keeps the deleted farm out of a joined Excel read again", async () => {
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" }), feature(2, { Name: "F-2" })],
      }),
      excel([
        templateRow("F-1", [null, null, null]),
        templateRow("F-2", [null, null, null]),
      ]),
      await context("CO")
    );
    const [reread] = await rereadSources(
      [withoutRow(source, 0)!],
      await context("CR")
    );

    expect(sourceListedRows(reread).map(({ index }) => index)).toEqual([1]);
  });

  it("starts over when an Excel is detached, since the rows change", async () => {
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1", ...COMPLETE })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      await context()
    );
    const left = withoutRow(source, 0);
    expect(left).toBeNull();

    const detached = detachExcel(source);
    expect(detached.kind === "geo" && detached.removedRows).toEqual([]);
  });

  it("drops the source with its last farm, and a manual farm at once", async () => {
    let source: UploadSource | null = await threeFarms();
    source = withoutRow(source, 0);
    source = withoutRow(source!, 1);
    expect(source).not.toBeNull();
    expect(withoutRow(source!, 2)).toBeNull();
    expect(withoutRow(manual("M-1"), 0)).toBeNull();
  });
});

describe("a deleted row's problems", () => {
  const INVALID = ["GeoJSON", "Polygon", "[[malformed"];
  const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];
  // Row 5 of the template is the second farm
  const threeFarms = async (selectedCountry = "CR") =>
    readFileSource(
      excel([
        templateRow("F01", VALID),
        templateRow("F02", INVALID),
        templateRow("F03", VALID),
      ]),
      await context(selectedCountry)
    );
  const peruFarm = async (selectedCountry = "CO") =>
    readFileSource(
      excel(
        [templateRow("F01", VALID), templateRow("F02", VALID)],
        "datos.xlsx",
        ["CO", "PE"]
      ),
      await context(selectedCountry)
    );

  it("clears an Excel's error when the row that causes it is deleted", async () => {
    const source = await threeFarms();
    expect(sourceErrors(source)).toHaveLength(1);
    expect(isUploadable(source)).toBe(false);

    const left = withoutRow(source, 1)!;

    expect(sourceErrors(left)).toEqual([]);
    expect(isUploadable(left)).toBe(true);
    expect(sourceProblem(left, (await context()).t, "es")).toBeNull();
    expect(uploadSummary([left])).toMatchObject({ farms: 2, sourcesWithProblems: 0 });
  });

  it("keeps the error of row 5 when another row is deleted", async () => {
    const left = withoutRow(await threeFarms(), 0)!;

    expect(sourceErrors(left)).toEqual([
      "Coordenadas inválidas en la fila 5",
    ]);
    expect(isUploadable(left)).toBe(false);
    expect(uploadSummary([left]).sourcesWithProblems).toBe(1);
  });

  it("clears the other-country error when the row of that country is deleted", async () => {
    const source = await peruFarm();
    expect(sourceErrors(source)).toHaveLength(1);
    expect(isUploadable(source)).toBe(false);

    const left = withoutRow(source, 1)!;

    expect(sourceErrors(left)).toEqual([]);
    expect(isUploadable(left)).toBe(true);
  });

  it("clears a geo file's missing data when the features that miss it are deleted", async () => {
    const source = await readFileSource(
      geoFile("fincas.geojson", {
        format: "geojson",
        features: [
          feature(1, { id: "G-1", ...COMPLETE }),
          feature(2, { id: "G-2", ...COMPLETE, producerName: null }),
          feature(3, { id: "G-3", ...COMPLETE }),
        ],
      }),
      await context()
    );
    const { t } = await context();
    expect(isMissingData(source)).toBe(true);
    expect(sourceProblem(source, t, "es")).toContain("1");

    const left = withoutRow(source, 1)!;

    expect(isMissingData(left)).toBe(false);
    expect(sourceProblem(left, t, "es")).toBeNull();
    expect(sourceErrors(left)).toEqual([]);
    expect(isUploadable(left)).toBe(true);
    expect(sourceMissing(left as GeoSource)).toEqual({ attributes: [], features: 0, indexes: [] });
  });

  it("keeps the deleted row's error dropped when the file is read again", async () => {
    const source = withoutRow(await threeFarms("CR"), 1)!;

    const [other] = await rereadSources([source], await context("CO"));
    const [back] = await rereadSources([other], await context("CR"));

    expect(sourceErrors(other)).toEqual([]);
    expect(sourceErrors(back)).toEqual([]);
    expect(isUploadable(back)).toBe(true);
  });

  it("brings back the error of a row that is still listed when the file is read again", async () => {
    const source = withoutRow(await threeFarms("CR"), 0)!;

    const [reread] = await rereadSources([source], await context("CO"));

    expect(sourceErrors(reread)).toEqual([
      "Coordenadas inválidas en la fila 5",
    ]);
  });
});

describe("loadExcelFileFarmsData's row problems", () => {
  it("flags the row of another country alone and still validates the other rows", async () => {
    const { t } = await context("CO");
    const { rowProblems, errorMessages } = await loadExcelFileFarmsData(
      excel(
        [
          templateRow("F01", ["GeoJSON", "Polygon", "[[malformed"]),
          templateRow("F02", ["GeoJSON", "Polygon", GEOJSON_POLYGON]),
        ],
        "datos.xlsx",
        ["CO", "PE"]
      ),
      t,
      "es",
      "CO"
    );

    expect(rowProblems).toHaveLength(2);
    expect(rowProblems[0].otherCountry).toBeNull();
    expect(rowProblems[0].errors).toEqual([
      "Coordenadas inválidas en la fila 4",
    ]);
    expect(rowProblems[1].otherCountry).toContain("Perú");
    expect(rowProblems[1].errors).toEqual([]);
    expect(errorMessages[0]).toBe(rowProblems[1].otherCountry);
    expect(errorMessages).toHaveLength(2);
  });
});

describe("rowMark", () => {
  const INVALID = ["GeoJSON", "Polygon", "[[malformed"];
  const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];

  it("lists an Excel row's other-country message first, then its error, as bad", async () => {
    const source = await readFileSource(
      excel(
        [templateRow("F01", VALID), templateRow("F02", INVALID)],
        "datos.xlsx",
        ["CO", "PE"]
      ),
      await context("CO")
    );

    const mark = rowMark(source, 1);

    expect(mark?.tone).toBe("bad");
    expect(mark?.messages).toHaveLength(2);
    expect(mark?.messages[0]).toBe(source.kind === "excel" && source.rowProblems[1].otherCountry);
    expect(mark?.messages[1]).toBe(source.kind === "excel" && source.rowProblems[1].errors[0]);
    expect(rowMark(source, 0)).toBeNull();
  });

  it("gives null to an Excel row without problems", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", VALID)]),
      await context()
    );

    expect(rowMark(source, 0)).toBeNull();
  });

  it("gives a geo file's feature its own problems, warn when only data is missing", async () => {
    const source = await readFileSource(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: [
          feature(1, { id: "G-1", ...COMPLETE }),
          feature(2, { id: "G-2", ...COMPLETE, producerName: null }),
          {
            ...feature(3, { id: "G-3", ...COMPLETE }),
            geometryType: null,
            farmCoordinates: null,
            errors: [
              {
                code: "unsupported_geometry",
                message: "The feature is a LineString",
                params: { geometryType: "LineString" },
              },
            ],
          },
        ],
      }),
      await context()
    );

    expect(rowMark(source, 0)).toBeNull();
    expect(rowMark(source, 1)).toMatchObject({ tone: "warn" });
    expect(rowMark(source, 1)?.messages).toHaveLength(1);
    expect(rowMark(source, 2)).toMatchObject({ tone: "bad" });
  });

  it("gives null to a geo file with a joined Excel and to a manual source", async () => {
    const withMissing = await readFileSource(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: [feature(1, { id: "G-1", ...COMPLETE, producerName: null })],
      }),
      await context()
    );
    expect(rowMark(withMissing, 0)).not.toBeNull();
    if (withMissing.kind !== "geo") throw new Error("expected a geo source");
    const joined = {
      ...withMissing,
      excel: { name: "datos.xlsx", file: toFile(new Uint8Array([1]), "datos.xlsx"), rows: [], errorMessages: [] },
    } as unknown as GeoSource;

    expect(rowMark(joined, 0)).toBeNull();
    expect(rowMark(manual("M-1"), 0)).toBeNull();
  });
});

describe("a geo file read with the country's custom fields", () => {
  const CO_FIELDS: UploadField[] = [
    ...defaultUploadFields,
    makeCustomField({ id: "cert_rfa", required: true }),
  ];

  const readCo = async () => {
    const ctx = { ...(await context("CO")), fields: CO_FIELDS };
    const source = (await readFileSource(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: [
          feature(1, { id: "G-1", ...COMPLETE, cert_rfa: "RFA-1" }),
          feature(2, { id: "G-2", ...COMPLETE }),
          feature(3, { id: "G-3", ...COMPLETE }),
        ],
      }),
      ctx
    )) as GeoSource;
    return { source, t: ctx.t };
  };

  it("lists the missing custom field with the features that miss it, warning each row", async () => {
    const { source, t } = await readCo();

    expect(isMissingData(source)).toBe(true);
    expect(sourceMissing(source)).toEqual({ attributes: ["attr:cert_rfa"], features: 2, indexes: [1, 2] });
    expect(sourceProblem(source, t, "es")).toContain("certificación rfa");
    expect(sourceProblem(source, t, "es")).toContain("2 elementos");
    expect(rowMark(source, 0)).toBeNull();
    expect(rowMark(source, 1)).toMatchObject({ tone: "warn" });
    expect(source.attributeRows[0].attributes).toEqual({ cert_rfa: "RFA-1" });
  });

  it("names the field in the page language and uploads once the features are deleted", async () => {
    const { source } = await readCo();
    const { t } = await createTestI18n("en");

    expect(sourceProblem(source, t, "en")).toContain("rfa certification");

    const left = withoutRow(withoutRow(source, 2)!, 1)!;
    expect(isMissingData(left)).toBe(false);
    expect(isUploadable(left)).toBe(true);
  });
});

describe("a repeated ID inside one file", () => {
  const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];
  const REPEATED_IN_EXCEL =
    "El ID QA-401 se repite en el Excel (filas 4, 5)";
  const repeatedExcel = async () =>
    readFileSource(
      excel([
        templateRow("QA-401", VALID),
        templateRow("QA-401", VALID),
        templateRow("QA-402", VALID),
      ]),
      await context()
    );

  it("marks both rows of an Excel and blocks the file", async () => {
    const source = await repeatedExcel();

    expect(rowMark(source, 0)).toEqual({ messages: [REPEATED_IN_EXCEL], tone: "bad" });
    expect(rowMark(source, 1)).toEqual({ messages: [REPEATED_IN_EXCEL], tone: "bad" });
    expect(rowMark(source, 2)).toBeNull();
    expect(sourceErrors(source)).toEqual([REPEATED_IN_EXCEL]);
    expect(isUploadable(source)).toBe(false);
  });

  it("clears the marks when one of the rows is removed", async () => {
    const left = withoutRow(await repeatedExcel(), 1)!;

    expect(rowMark(left, 0)).toBeNull();
    expect(sourceErrors(left)).toEqual([]);
    expect(isUploadable(left)).toBe(true);
  });

  it("names the rows by their place in the file after a blank row", async () => {
    const source = await readFileSource(
      excel([
        templateRow("QA-401", VALID),
        [],
        templateRow("QA-401", VALID),
      ]),
      await context()
    );

    expect(sourceErrors(source)).toEqual([
      "El ID QA-401 se repite en el Excel (filas 4, 6)",
    ]);
  });

  it("marks the features of a geo file that share an ID, as the upload compares IDs", async () => {
    const source = await readFileSource(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: [
          feature(1, { id: "G-1", ...COMPLETE }),
          feature(2, { id: "G-2", ...COMPLETE }),
          feature(3, { id: " G-1 ", ...COMPLETE }),
          feature(4, { ...COMPLETE }),
          feature(5, { ...COMPLETE }),
        ],
      }),
      await context()
    );
    const text = "El ID G-1 se repite en el archivo geográfico (elementos 1, 3)";

    expect(rowMark(source, 0)).toEqual({ messages: [text], tone: "bad" });
    expect(rowMark(source, 2)).toEqual({ messages: [text], tone: "bad" });
    expect(rowMark(source, 1)).toBeNull();
    expect(rowMark(source, 3)).toBeNull();
    expect(rowMark(source, 4)).toBeNull();
    expect(sourceErrors(source)).toContain(text);
    expect(isMissingData(source)).toBe(false);
    expect(sourceErrors(withoutRow(source, 2)!)).not.toContain(text);
  });

  it("leaves a geo file joined to an Excel to the join's own check", async () => {
    const source = await readGeoFileWithExcel(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: [feature(1, { id: "G-1" }), feature(2, { id: "G-1" })],
      }),
      excel([templateRow("G-1", [null, null, null])]),
      await context()
    );

    expect(rowMark(source, 0)).toBeNull();
    expect(sourceErrors(source)).toEqual([
      "El ID G-1 se repite en el archivo geográfico",
    ]);
  });
});

describe("the notice of a geo file missing data names few features", () => {
  const CO_FIELDS: UploadField[] = [
    ...defaultUploadFields,
    makeCustomField({ id: "certificac", required: true }),
  ];

  const readMissing = async (missingIds: string[], language: "es" | "en" = "es") => {
    const ids = ["QA-G-101", "QA-G-102", "QA-G-103", "QA-G-104", "QA-G-105"];
    const ctx = { ...(await context("CO")), fields: CO_FIELDS };
    const source = (await readFileSource(
      geoFile("lotes.geojson", {
        format: "geojson",
        features: ids.map((id, index) =>
          feature(index + 1, {
            id,
            ...COMPLETE,
            ...(missingIds.includes(id) ? {} : { certificac: "RFA" }),
          })
        ),
      }),
      ctx
    )) as GeoSource;
    const { t } = language === "es" ? ctx : await createTestI18n(language);
    return { source, t };
  };

  it("names the feature by its position and ID", async () => {
    const { source, t } = await readMissing(["QA-G-103"]);

    expect(sourceProblem(source, t, "es")).toBe(
      "Faltan datos en 1 elemento (certificación rfa): elemento 3 (ID QA-G-103). Adjunta el Excel de producción con su ID, o agrega esos atributos al archivo."
    );
  });

  it("names up to 3 features, in English too", async () => {
    const { source, t } = await readMissing(["QA-G-101", "QA-G-102", "QA-G-105"], "en");

    expect(sourceProblem(source, t, "en")).toBe(
      "Data is missing in 3 features (rfa certification): feature 1 (ID QA-G-101); feature 2 (ID QA-G-102); feature 5 (ID QA-G-105). Attach the production Excel with their IDs, or add those attributes to the file."
    );
  });

  it("names none when 4 features miss data", async () => {
    const { source, t } = await readMissing(["QA-G-101", "QA-G-102", "QA-G-103", "QA-G-104"]);

    expect(sourceProblem(source, t, "es")).toBe(
      "Faltan datos en 4 elementos (certificación rfa). Adjunta el Excel de producción con sus IDs, o agrega esos atributos al archivo."
    );
  });

  it("neither counts nor names a removed row", async () => {
    const { source, t } = await readMissing(["QA-G-101", "QA-G-102"]);

    const left = withoutRow(source, 0)!;

    expect(sourceProblem(left, t, "es")).toBe(
      "Faltan datos en 1 elemento (certificación rfa): elemento 2 (ID QA-G-102). Adjunta el Excel de producción con su ID, o agrega esos atributos al archivo."
    );
  });
});

describe("sourceProblemLines", () => {
  const INVALID = ["GeoJSON", "Polygon", "[[malformed"];
  const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];

  it("offers the template for an Excel missing a required column", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", VALID)]),
      { ...(await context()), fields: RFA_FIELDS }
    );

    expect(sourceProblemLines(source)).toEqual([
      { text: sourceErrors(source)[0], template: "template" },
    ]);
  });

  it("offers the geo template for a joined Excel missing a required column", async () => {
    const source = await readGeoFileWithExcel(
      geoFile("poligonos.kmz", {
        format: "kmz",
        features: [feature(1, { Name: "F-1" })],
      }),
      excel([templateRow("F-1", [null, null, null])]),
      { ...(await context()), fields: RFA_FIELDS }
    );

    expect(sourceProblemLines(source)).toEqual([
      { text: sourceErrors(source)[0], template: "templateGeo" },
    ]);
  });

  it("offers no template for row errors, in the order of sourceErrors", async () => {
    const source = await readFileSource(
      excel([templateRow("F01", INVALID), templateRow("F02", INVALID)]),
      await context()
    );

    const lines = sourceProblemLines(source);

    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((line) => line.text)).toEqual(sourceErrors(source));
    expect(lines.every((line) => line.template === null)).toBe(true);
  });
});

describe("rowState", () => {
  const INVALID = ["GeoJSON", "Polygon", "[[malformed"];
  const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];
  const threeRows = async () =>
    readFileSource(
      excel([
        templateRow("F01", VALID),
        templateRow("F02", INVALID),
        templateRow("F03", VALID),
      ]),
      await context()
    );

  it("marks the row with the error and leaves out the others of a rejected file", async () => {
    const source = await threeRows();

    expect([0, 1, 2].map((index) => rowState(source, index))).toEqual([
      "excluded",
      "error",
      "excluded",
    ]);
  });

  it("keeps the position of the rows after one is deleted", async () => {
    const source = withoutRow(await threeRows(), 1)!;

    expect(rowState(source, 0)).toBe("valid");
    expect(rowState(source, 2)).toBe("valid");
  });

  it("gives a manual farm the valid state", () => {
    expect(rowState(manual("M-1"), 0)).toBe("valid");
  });
});

describe("rowCounts", () => {
  it("counts every listed farm, and those of the files that can be uploaded", async () => {
    const VALID = ["GeoJSON", "Polygon", GEOJSON_POLYGON];
    const INVALID = ["GeoJSON", "Polygon", "[[malformed"];
    const ctx = await context();
    const sources = [
      await readFileSource(
        excel([templateRow("F01", VALID), templateRow("F02", VALID)]),
        ctx
      ),
      await readFileSource(
        excel([
          templateRow("F03", VALID),
          templateRow("F04", INVALID),
          templateRow("F05", VALID),
        ]),
        ctx
      ),
      manual("M-1"),
    ];

    expect(rowCounts(sources)).toEqual({ listed: 6, valid: 3 });
  });
});
