import ExcelJS from "exceljs";
import type { TFunction } from "i18next";
import type { UploadField } from "@/interfaces/UploadField";
import type { TemplateColumn } from "./excel";
import { styleSheetCell, TEMPLATE_ROW_HEIGHTS } from "./excelLook";
import { FIELD_COLUMNS } from "./uploadFields";

/** Method 1's template (with coordinates) or method 3's (without them, ID required). */
export type TemplateVariant = "coordinates" | "geo";

export type TemplateLanguage = "es" | "en";

export interface TemplateColumnSpec {
  /** A `TemplateColumn` for core and builtin columns, the field's key for a custom one. */
  key: string;
  header: string;
  example: string;
  mandatory: boolean;
  /** The field is needed for the EUDR due diligence: row 1 says so and the header is green. */
  eudr: boolean;
  /** Date columns are text, so Excel keeps a typed date as written. */
  textFormat: boolean;
}

/** The last row the template's borders and date formats reach. */
export const TEMPLATE_LAST_ROW = 940;

const COORDINATE_COLUMNS: readonly TemplateColumn[] = FIELD_COLUMNS.coordinates;

/** Columns every template marks mandatory, whatever the country's fields say. */
export const CORE_MANDATORY_COLUMNS: readonly TemplateColumn[] = ["producerName"];

/** The core columns a variant marks mandatory: the coordinates, or the ID without them. */
export const mandatoryCoreColumns = (
  variant: TemplateVariant
): ReadonlySet<TemplateColumn> =>
  new Set<TemplateColumn>([
    ...CORE_MANDATORY_COLUMNS,
    ...(variant === "geo" ? (["id"] as const) : COORDINATE_COLUMNS),
  ]);

const DATE_COLUMNS: readonly string[] = ["productionDate", "productionDateEnd"];

const fixedHeader = (t: TFunction, language: string, column: string) =>
  t(`common:uploadTemplate:columns:${column}`, { lng: language });

const fixedExample = (t: TFunction, language: string, column: string) =>
  t(`common:uploadTemplate:examples:${column}`, { lng: language });

/**
 * The template's columns for a country's fields, in their order: one per column of
 * each enabled field. A disabled field has none; the coordinates have none in the
 * `geo` variant.
 */
export const templateColumns = (
  fields: readonly UploadField[],
  variant: TemplateVariant,
  t: TFunction,
  language: TemplateLanguage
): TemplateColumnSpec[] => {
  const coreMandatory = mandatoryCoreColumns(variant);
  const fixed = (column: TemplateColumn, mandatory: boolean) => ({
    key: column,
    header: fixedHeader(t, language, column),
    example: fixedExample(t, language, column),
    mandatory,
    textFormat: DATE_COLUMNS.includes(column),
  });

  const dateDisabled = fields.some(
    (field) => field.id === "productionDate" && !field.enabled
  );

  return fields.flatMap((field): TemplateColumnSpec[] => {
    if (!field.enabled) return [];
    if (field.id === "productionDateEnd" && dateDisabled) return [];

    if (field.kind === "custom") {
      return [
        {
          key: field.id,
          header: field.label[language],
          example:
            field.example?.[language] ??
            t(`common:uploadTemplate:hints:${field.type}`, { lng: language }),
          mandatory: field.required,
          eudr: field.eudr,
          textFormat: field.type === "date",
        },
      ];
    }

    if (field.id === "coordinates" && variant === "geo") return [];

    const columns = FIELD_COLUMNS[field.id];
    if (columns.length === 1) {
      const [column] = columns;
      const mandatory =
        field.kind === "core" ? coreMandatory.has(column) : field.required;
      return [
        {
          ...fixed(column, mandatory),
          eudr: field.eudr,
          header: field.label[language],
          example:
            column === "id" && variant === "geo"
              ? fixedExample(t, language, "idGeo")
              : fixedExample(t, language, column),
        },
      ];
    }

    return columns.map((column) => ({
      ...fixed(
        column,
        field.kind === "builtin"
          ? field.required
          : field.id === "documents" ? false : coreMandatory.has(column)
      ),
      eudr: field.eudr,
    }));
  });
};

const WIDE_COLUMNS: Record<string, number> = {
  farmCoordinates: 36,
  id: 21,
};
const DEFAULT_COLUMN_WIDTH = 24;
// Row 2 shows two lines. A field's name can have 60 characters, and over 30 it may
// not fit in two at the default width.
const LONG_HEADER_LENGTH = 30;
const LONG_HEADER_WIDTH = 42;

const columnWidth = ({ key, header }: TemplateColumnSpec): number =>
  header.length > LONG_HEADER_LENGTH
    ? LONG_HEADER_WIDTH
    : (WIDE_COLUMNS[key] ?? DEFAULT_COLUMN_WIDTH);

/** One cell of a row below the template's example row. */
export type TemplateCell = string | number | null;

/**
 * The template as an .xlsx file, in Monbo's look, with
 * `rows` from row 4 (an example file's farms).
 */
export const buildUploadTemplate = async (
  columns: readonly TemplateColumnSpec[],
  t: TFunction,
  language?: TemplateLanguage,
  rows: readonly (readonly TemplateCell[])[] = []
): Promise<Blob> => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(
    t("common:uploadTemplate:sheet", { lng: language })
  );
  const mark = t("common:uploadTemplate:mandatory", { lng: language });

  const eudrMark = t("common:uploadTemplate:eudr", { lng: language });
  const markOf = (column: TemplateColumnSpec) =>
    [column.mandatory ? mark : null, column.eudr ? eudrMark : null]
      .filter(Boolean)
      .join(" · ") || null;

  sheet.addRow(columns.map(markOf));
  sheet.addRow(columns.map((column) => column.header));
  sheet.addRow(columns.map((column) => column.example));
  rows.forEach((row) => sheet.addRow([...row]));
  TEMPLATE_ROW_HEIGHTS.forEach((height, idx) => {
    sheet.getRow(idx + 1).height = height;
  });

  columns.forEach((column, idx) => {
    sheet.getColumn(idx + 1).width = columnWidth(column);

    for (let row = 1; row <= TEMPLATE_LAST_ROW; row++) {
      const cell = sheet.getCell(row, idx + 1);
      styleSheetCell(cell, row, { eudr: column.eudr });
      if (row === 2 || row === 3) {
        cell.alignment = { vertical: "middle", wrapText: true };
      }
      if (row >= 3 && column.textFormat) cell.numFmt = "@";
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
};

/** `m1-upload-file-template[-geo]-<cc>-<lang>.xlsx`, the country in lower case. */
export const uploadTemplateFileName = (
  country: string,
  language: TemplateLanguage,
  variant: TemplateVariant
): string =>
  `m1-upload-file-template${variant === "geo" ? "-geo" : ""}-${country.toLowerCase()}-${language}.xlsx`;
