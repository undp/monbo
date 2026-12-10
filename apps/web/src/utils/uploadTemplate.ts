import ExcelJS from "exceljs";
import type { TFunction } from "i18next";
import type { UploadField } from "@/interfaces/UploadField";
import type { TemplateColumn } from "./excel";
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
  /** Date columns are text, so Excel keeps a typed date as written. */
  textFormat: boolean;
}

/** The last row the template's borders and date formats reach. */
export const TEMPLATE_LAST_ROW = 940;

const COORDINATE_COLUMNS: readonly TemplateColumn[] = FIELD_COLUMNS.coordinates;

/** Columns every template marks mandatory, whatever the country's fields say. */
export const CORE_MANDATORY_COLUMNS: readonly TemplateColumn[] = [
  "producerName",
  "productionDate",
  "productionQuantity",
  "productionQuantityUnit",
  "cropType",
];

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

  return fields.flatMap((field): TemplateColumnSpec[] => {
    if (!field.enabled) return [];

    if (field.kind === "custom") {
      return [
        {
          key: field.id,
          header: field.label[language],
          example:
            field.example?.[language] ??
            t(`common:uploadTemplate:hints:${field.type}`, { lng: language }),
          mandatory: field.required,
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
          header: field.label[language],
          example:
            column === "id" && variant === "geo"
              ? fixedExample(t, language, "idGeo")
              : fixedExample(t, language, column),
        },
      ];
    }

    return columns.map((column) =>
      fixed(
        column,
        field.id === "documents"
          ? field.required && column === "documentUrl1"
          : coreMandatory.has(column)
      )
    );
  });
};

const BORDER: Partial<ExcelJS.Borders> = {
  left: { style: "thin", color: { argb: "FF000000" } },
  right: { style: "thin", color: { argb: "FF000000" } },
  top: { style: "thin", color: { argb: "FF000000" } },
  bottom: { style: "thin", color: { argb: "FF000000" } },
};

const solidFill = (argb: string): ExcelJS.Fill => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb },
  bgColor: { argb },
});

const WIDE_COLUMNS: Record<string, number> = {
  farmCoordinates: 36,
  id: 21,
};
const DEFAULT_COLUMN_WIDTH = 24;

/** One cell of a row below the template's example row. */
export type TemplateCell = string | number | null;

/**
 * The template as an .xlsx file, styled like the static templates it replaces, with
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

  sheet.addRow(columns.map((column) => (column.mandatory ? mark : null)));
  sheet.addRow(columns.map((column) => column.header));
  sheet.addRow(columns.map((column) => column.example));
  rows.forEach((row) => sheet.addRow([...row]));
  sheet.getRow(1).height = 16.5;
  sheet.getRow(2).height = 36.75;
  sheet.getRow(3).height = 48;

  columns.forEach((column, idx) => {
    sheet.getColumn(idx + 1).width =
      WIDE_COLUMNS[column.key] ?? DEFAULT_COLUMN_WIDTH;

    for (let row = 1; row <= TEMPLATE_LAST_ROW; row++) {
      const cell = sheet.getCell(row, idx + 1);
      cell.border = BORDER;
      if (row === 1) {
        cell.fill = solidFill("FF0B5394");
        cell.font = {
          name: "Arial",
          italic: true,
          size: 12,
          color: { argb: "FFFFFFFF" },
        };
      } else if (row === 2) {
        cell.fill = solidFill("FFA6C9EB");
        cell.font = { name: "Arial", bold: true, size: 12 };
        cell.alignment = { vertical: "middle" };
      } else if (row === 3) {
        cell.font = {
          name: "Arial",
          italic: true,
          size: 12,
          color: { argb: "FF999999" },
        };
        cell.alignment = {
          vertical: "middle",
          wrapText: true,
          horizontal: column.textFormat ? "right" : undefined,
        };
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
