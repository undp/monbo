import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readTemplateFixture, toFile } from "@/test/files";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import type { UploadField } from "@/interfaces/UploadField";
import { defaultUploadFields } from "@/test/uploadFields";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import { formatReportDate } from "./dates";
import { loadExcelFileFarmsData } from "./excel";

// The default upload templates (test fixtures), read the way the upload page
// reads them. The API's regression suite checks the same files.

const LOCALES: TestLocale[] = ["es", "en"];
const COUNTRY = "CR";
const POLYGON = "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]";
const PRODUCTION_DATE = new Date(2024, 10, 25);
const PRODUCTION_DATE_END = new Date(2025, 4, 31);

const templateBytes = (locale: TestLocale) =>
  readTemplateFixture(locale);

// One farm row, in the templates' column order (row 2), with a distinct value per
// column so a column the parser doesn't recognize shows up as a missing value.
const FARM_ROW = [
  "F01",
  "Ana Pérez",
  PRODUCTION_DATE,
  PRODUCTION_DATE_END,
  48.5,
  "kg",
  "Alajuela",
  "GeoJSON",
  "Polygon",
  POLYGON,
  6.71,
  "Café Arábica",
  "Cooperativa Tierra de Sabores",
  "Declaración Jurada",
  "https://example.org/declaracion",
  "Permiso de uso de tierras",
  "https://example.org/permiso",
];

/** The template with the farm row after the example row, as an uploaded file. */
const filledTemplate = (
  locale: TestLocale,
  edit: (sheet: XLSX.WorkSheet) => void = () => {}
) => {
  const workbook = XLSX.read(templateBytes(locale), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  XLSX.utils.sheet_add_aoa(sheet, [FARM_ROW], { origin: "A4", cellDates: true });
  edit(sheet);
  const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  return toFile(bytes, `farms-${locale}.xlsx`);
};

const load = async (
  file: File,
  locale: TestLocale,
  fields: UploadField[] | null = defaultUploadFields
) => {
  const { t } = await createTestI18n(locale);
  return loadExcelFileFarmsData(file, t, locale, COUNTRY, { fields });
};

// The same files read with the default fields and with none: both are today's reader.
const READS = LOCALES.flatMap((locale) => [
  [locale, "the default fields", defaultUploadFields],
  [locale, "no fields", null],
]) as [TestLocale, string, UploadField[] | null][];

describe.each(READS)("the %s upload template read with %s", (locale, _with, fields) => {
  it("parses empty: the example row is not a farm", async () => {
    const file = toFile(templateBytes(locale), `template-${locale}.xlsx`);
    expect(await load(file, locale, fields)).toEqual({
      data: [],
      errorMessages: [],
      rowProblems: [],
      rowsWithCoordinates: 0,
      fileErrors: [],
      rowNumbers: [],
      notices: [],
    });
  });

  it("maps every column of a filled row", async () => {
    const { data, errorMessages } = await load(filledTemplate(locale), locale, fields);

    expect(errorMessages).toEqual([]);
    expect(data).toHaveLength(1);
    const [farm] = data;
    expect(farm).not.toHaveProperty("attributes");
    expect(farm).toEqual({
      id: "F01",
      producerName: "Ana Pérez",
      productionDate: "2024-11-25",
      productionDateEnd: "2025-05-31",
      productionQuantity: 48.5,
      productionQuantityUnit: "kg",
      region: "Alajuela",
      coordinatesFormat: "GeoJSON",
      geometryType: "Polygon",
      farmCoordinates: POLYGON,
      area: 6.71,
      cropType: "Café Arábica",
      association: "Cooperativa Tierra de Sabores",
      documents: [
        { name: "Declaración Jurada", url: "https://example.org/declaracion" },
        { name: "Permiso de uso de tierras", url: "https://example.org/permiso" },
      ],
    });
  });

  it("shows the date format and the end-date column in the template", () => {
    const workbook = XLSX.read(templateBytes(locale), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const format = locale === "es" ? "dd/mm/aaaa" : "dd/mm/yyyy";
    expect(sheet["D2"].v).toBe(
      locale === "es" ? "Fecha fin producción" : "Production end date"
    );
    expect(sheet["D1"]).toBeUndefined();
    expect(sheet["C3"].v).toContain(format);
    expect(sheet["C3"].v).toContain("25/11/2024");
    expect(sheet["D3"].v).toContain(format);
  });

  it.each<[string, "coordinates" | "geo"]>([
    ["the farm template", "coordinates"],
    ["the geo template", "geo"],
  ])("formats the production date cells of %s as text", (_name, variant) => {
    // sheetStubs keeps the empty styled cells, whose number format is the evidence.
    const workbook = XLSX.read(readTemplateFixture(locale, variant), {
      type: "array",
      cellNF: true,
      sheetStubs: true,
    });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    for (const address of ["C4", "D4", "C200", "D200"]) {
      expect(sheet[address]?.z, address).toBe("@");
    }
    expect(sheet["E4"]?.z).not.toBe("@");
  });

  it.each<[string, "coordinates" | "geo"]>([
    ["the farm template", "coordinates"],
    ["the geo template", "geo"],
  ])(
    "styles the end-date column of %s like the production date",
    async (_name, variant) => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(
        readTemplateFixture(locale, variant) as unknown as ArrayBuffer
      );
      const sheet = workbook.worksheets[0];
      const style = (cell: ExcelJS.Cell) => ({
        border: cell.border,
        font: cell.font,
        fill: cell.fill,
        numFmt: cell.numFmt,
        alignment: cell.alignment,
      });

      expect(sheet.rowCount).toBeGreaterThan(3);
      for (let row = 1; row <= sheet.rowCount; row++) {
        expect(style(sheet.getCell(row, 4)), `D${row}`).toEqual(
          style(sheet.getCell(row, 3))
        );
      }
      const border = sheet.getCell("D4").border;
      for (const side of ["left", "right", "top", "bottom"] as const) {
        expect(border?.[side], `D4 ${side}`).toBeDefined();
      }
    }
  );

  it("doesn't recognize a renamed header", async () => {
    const file = filledTemplate(locale, (sheet) => {
      sheet["B2"] = { t: "s", v: "Productor" };
    });
    const { data, errorMessages, fileErrors } = await load(file, locale, fields);

    expect(data[0]).not.toHaveProperty("producerName");
    expect(errorMessages).toHaveLength(1);
    expect(fileErrors).toEqual(errorMessages);
  });
});

describe.each(TIME_ZONES)("an uploaded production date in %s", (zone) => {
  inTimeZone(zone);

  const loaded = async (edit: (sheet: XLSX.WorkSheet) => void) =>
    load(filledTemplate("es", edit), "es");

  const shownDate = async (edit: (sheet: XLSX.WorkSheet) => void) => {
    const { data } = await loaded(edit);
    return formatReportDate(data[0].productionDate as string, "es");
  };

  it("is the day of a date cell", async () => {
    const edit = (sheet: XLSX.WorkSheet) => {
      // Built here, after the zone is set: a date cell holds a local day.
      XLSX.utils.sheet_add_aoa(sheet, [[new Date(2025, 0, 15)]], {
        origin: "C4",
        cellDates: true,
      });
    };
    expect(await shownDate(edit)).toBe("15 ene 2025");
    expect((await loaded(edit)).data[0].productionDate).toBe("2025-01-15");
  });

  it("is the day of a text cell, as in regression_farms.xlsx", async () => {
    const edit = (sheet: XLSX.WorkSheet) => {
      sheet["C4"] = { t: "s", v: "2025-01-15" };
    };
    expect(await shownDate(edit)).toBe("15 ene 2025");
    expect((await loaded(edit)).data[0].productionDate).toBe("2025-01-15");
  });

  it("reads day-first text as the day written, not the month", async () => {
    const { data, errorMessages } = await loaded((sheet) => {
      sheet["C4"] = { t: "s", v: "05/03/2024" };
    });
    expect(errorMessages).toEqual([]);
    expect(data[0].productionDate).toBe("2024-03-05");
  });

  it("reads a production range", async () => {
    const { data, errorMessages } = await loaded((sheet) => {
      sheet["C4"] = { t: "s", v: "2024-01-01" };
      sheet["D4"] = { t: "s", v: "2024-06-30" };
    });
    expect(errorMessages).toEqual([]);
    expect(data[0].productionDate).toBe("2024-01-01");
    expect(data[0].productionDateEnd).toBe("2024-06-30");
  });

  it("reports month-first text on its row", async () => {
    const { errorMessages } = await loaded((sheet) => {
      sheet["C4"] = { t: "s", v: "03/25/2024" };
    });
    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("4");
    expect(errorMessages[0]).toContain("03/25/2024");
    expect(errorMessages[0]).toContain("dd/mm/aaaa");
  });

  it("gives a single date to a sheet without the end-date column", async () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["", "OBLIGATORIO"],
      [
        "ID",
        "Nombre productor",
        "Fecha producción",
        "Cantidad producción",
        "Unidad cantidad producción",
        "Tipo de cultivo",
        "Formato coordenadas",
        "Tipo geometría",
        "Coordenadas finca",
      ],
      ["Ejemplo"],
      ["F01", "Ana Pérez", "05/03/2024", 48.5, "kg", "Café", "GeoJSON", "Polygon", POLYGON],
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const { data, errorMessages } = await load(toFile(bytes, "old.xlsx"), "es");

    expect(errorMessages).toEqual([]);
    expect(data[0].productionDate).toBe("2024-03-05");
    expect(data[0].productionDateEnd).toBeUndefined();
  });
});
