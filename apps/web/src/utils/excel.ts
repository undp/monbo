import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import { TFunction } from "i18next";
import { getCountryName } from "@/utils/countries";
import {
  CORE_NUMBER_COLUMNS,
  echoFieldValue,
  isAmbiguousNumber,
  isInvalidCoreNumber,
  isOutOfRangeCoreNumber,
  readCustomValue,
} from "@/utils/fieldValues";
import { styleSheetCell, TEMPLATE_ROW_HEIGHTS } from "@/utils/excelLook";
import { AS_TEXT } from "@/utils/asText";
import { readProductionDay } from "@/utils/productionDate";
import { RowProblems, problemMessages } from "@/utils/rowProblems";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import {
  CUSTOM_PREFIX,
  getHeaderKey,
  headerKeywordsMappings,
  headerMatcher,
  normalizeHeader,
} from "@/utils/templateHeaders";
import { FIELD_COLUMNS, pairedMissingColumns } from "@/utils/uploadFields";
import { mandatoryCoreColumns, type TemplateVariant } from "@/utils/uploadTemplate";

export { getHeaderKey, headerMatcher };
export {
  geoAttributeAcceptedNames,
  geoAttributeMappings,
  type GeoAttributeKey,
  type GeoAttributeNames,
} from "@/utils/geoAttributes";

// TODO: refactor to use only the exceljs library

/**
 * Validates a single coordinate pair [longitude, latitude].
 * @param coord - The coordinate pair to validate
 * @returns boolean indicating if the coordinate is valid
 */
const isValidCoordinatePair = (coord: unknown): boolean => {
  if (!Array.isArray(coord) || coord.length !== 2) {
    return false;
  }

  // Both longitude and latitude must be numbers
  if (typeof coord[0] !== "number" || typeof coord[1] !== "number") {
    return false;
  }

  // Basic coordinate range validation
  if (coord[0] < -180 || coord[0] > 180 || coord[1] < -90 || coord[1] > 90) {
    return false;
  }

  return true;
};

/**
 * Validates a linear ring (array of coordinate pairs).
 * @param ring - The linear ring to validate
 * @returns boolean indicating if the ring is valid
 */
const isValidLinearRing = (ring: unknown): boolean => {
  if (!Array.isArray(ring) || ring.length < 4) {
    return false; // At least 4 points needed for a closed ring
  }

  // Each coordinate must be a valid coordinate pair
  for (const coord of ring) {
    if (!isValidCoordinatePair(coord)) {
      return false;
    }
  }

  return true;
};

/**
 * Validates an array of linear rings.
 * @param rings - The array of linear rings to validate
 * @returns boolean indicating if all rings are valid
 */
const isValidLinearRings = (rings: unknown): boolean => {
  if (!Array.isArray(rings) || rings.length === 0) {
    return false;
  }

  // Each linear ring must be valid
  for (const ring of rings) {
    if (!isValidLinearRing(ring)) {
      return false;
    }
  }

  return true;
};

/**
 * Validates WKT (Well-Known Text) coordinate format.
 * WKT format examples: POINT(-84.00230098 9.87830771), POLYGON((-84.02 9.83, -84.01 9.82, ...))
 * @param coordinates - The coordinate string to validate
 * @returns boolean indicating if the coordinates are valid WKT format
 */
const validateWKTCoordinates = (coordinates: string): boolean => {
  // Basic WKT validation - should start with geometry type and contain parentheses
  // const allWktRegex =
  //   /^(POINT|LINESTRING|POLYGON|MULTIPOINT|MULTILINESTRING|MULTIPOLYGON|GEOMETRYCOLLECTION)\s*\(/i;
  const wktRegex = /^(POINT|POLYGON|MULTIPOLYGON)\s*\(/i;
  return wktRegex.test(coordinates.trim());
};

const isOpenRing = (ring: unknown[]): boolean => {
  const first = ring[0] as unknown[];
  const last = ring[ring.length - 1] as unknown[];
  return first[0] !== last[0] || first[1] !== last[1];
};

const isPositionList = (value: unknown): value is unknown[][] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (position) => Array.isArray(position) && typeof position[0] === "number"
  );

const geoJSONRings = (parsed: unknown): unknown[] => {
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) =>
    isPositionList(item) ? [item] : geoJSONRings(item)
  );
};

const wktRings = (coordinates: string): number[][][] =>
  [...coordinates.matchAll(/\(([^()]+)\)/g)].map((match) =>
    match[1]
      .split(",")
      .map((position) => position.trim().split(/\s+/).slice(0, 2).map(Number))
  );

/**
 * True when a polygon or multipolygon has a ring whose last position differs from its first.
 * Unreadable input is false: the coordinates check reports it.
 */
export const hasOpenRing = (
  coordinatesFormat: string,
  coordinates: string
): boolean => {
  const text = coordinates.trim();
  if (coordinatesFormat === "GeoJSON") {
    try {
      return geoJSONRings(JSON.parse(text)).some((ring) =>
        isOpenRing(ring as unknown[])
      );
    } catch {
      return false;
    }
  }
  if (coordinatesFormat === "WKT" && /^(POLYGON|MULTIPOLYGON)\s*\(/i.test(text)) {
    return wktRings(text).some(isOpenRing);
  }
  return false;
};

/**
 * Validates GeoJSON Point coordinate format.
 * Format: [-84.00230098, 9.87830771]
 * @param coordinates - The coordinate string to validate
 * @returns boolean indicating if the coordinates are valid GeoJSON Point format
 */
const validateGeoJSONPointCoordinates = (coordinates: string): boolean => {
  // GeoJSON Point: [longitude, latitude] - exactly 2 numbers
  try {
    const parsed = JSON.parse(coordinates.trim());
    return isValidCoordinatePair(parsed);
  } catch {
    return false;
  }
};

/**
 * Validates GeoJSON Polygon coordinate format.
 * Format: [[[-84.02, 9.83],[-84.01, 9.82],...]] - array of linear rings
 * @param coordinates - The coordinate string to validate
 * @returns boolean indicating if the coordinates are valid GeoJSON Polygon format
 */
const validateGeoJSONPolygonCoordinates = (coordinates: string): boolean => {
  try {
    const parsed = JSON.parse(coordinates.trim());

    // Must be an array of linear rings
    return isValidLinearRings(parsed);
  } catch {
    return false; // Invalid JSON
  }
};

/**
 * Validates GeoJSON MultiPolygon coordinate format.
 * Format: [[[[-84.06, 9.83],[-84.07, 9.84],...]],[[[-84.99, 10.75],...]]] - array of polygons
 * @param coordinates - The coordinate string to validate
 * @returns boolean indicating if the coordinates are valid GeoJSON MultiPolygon format
 */
const validateGeoJSONMultiPolygonCoordinates = (
  coordinates: string
): boolean => {
  try {
    const parsed = JSON.parse(coordinates.trim());

    // Must be an array of polygons
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return false;
    }

    // Each polygon must be an array of linear rings
    for (const polygon of parsed) {
      if (!isValidLinearRings(polygon)) {
        return false;
      }
    }

    return true;
  } catch {
    return false; // Invalid JSON
  }
};

/**
 * Creates an Excel cell object with line break support and centered vertical alignment.
 *
 * @param {string} value - The text content to be displayed in the cell
 * @returns {XLSX.CellObject} A cell object configured with text wrapping and vertical centering
 *
 * @example
 * const cell = createCellWithLineBreaks("Line 1\nLine 2");
 * // Returns a cell object that will display the text on multiple lines
 *
 * @remarks
 * The returned cell object has the following properties:
 * - Value (v): The actual text content
 * - Type (t): Set to "s" for string
 * - Style (s): Contains alignment settings for text wrapping and vertical centering
 */
export const createCellWithLineBreaks = (
  value: string
): string | XLSX.CellObject => {
  return {
    v: value
      .split("\r\n")
      .join(String.fromCharCode(13) + String.fromCharCode(10)), // The cell value
    t: "s", // Type: string
    s: {
      alignment: {
        wrapText: true, // Enable text wrapping
        vertical: "center",
      },
    },
  };
  // Replace \n with the ASCII character for line feed (char 10)
  const valueWithChar10 = value.replace(/\n/g, String.fromCharCode(13));
  // Create XML with explicit line breaks
  const xmlValue = value.includes("\n")
    ? value.split("\n").join(String.fromCharCode(13) + String.fromCharCode(10))
    : value;

  return {
    v: valueWithChar10, // The cell value
    t: "s", // Type: string
    h: xmlValue,
    s: {
      alignment: {
        wrapText: true, // Enable text wrapping
        vertical: "center",
      },
    },
  };
};

/**
 * Reads an Excel file and returns a workbook object.
 *
 * @param {File} file - The Excel file to be read
 * @returns {Promise<XLSX.WorkBook>} A promise that resolves to the workbook object
 *
 * @remarks
 * This function:
 * - Uses FileReader to read the file as an ArrayBuffer
 * - Configures XLSX to parse dates properly using cellDates option
 * - Returns a Promise that resolves with the parsed workbook
 *
 * @example
 * const fileInput = document.getElementById('fileInput');
 * fileInput.addEventListener('change', async (event) => {
 *   const file = event.target.files[0];
 *   const workbook = await readExcel(file);
 *   // Process workbook data
 * });
 *
 * @throws {Error} If the file cannot be read or parsed as an Excel workbook
 */
export const readExcel = async (file: File): Promise<XLSX.WorkBook> => {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = (event) => {
      // This runs in an event, outside the promise: an exception must be passed on
      try {
        const binaryStr = event.target?.result;
        const workbook = XLSX.read(binaryStr, {
          type: "binary",
          cellDates: true,
          raw: true, // To prevent type conversion
          cellText: true, // To get raw text values
        });

        resolve(workbook);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = (event) => {
      reject(event);
    };
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Retrieves the data of a specific sheet from a workbook by its name.
 *
 * @param {XLSX.WorkBook} workbook - The workbook object containing multiple sheets.
 * @param {string} sheetName - The name of the sheet to retrieve data from.
 * @returns {XLSX.WorkSheet} The sheet data corresponding to the provided sheet name.
 * @throws {Error} If the sheet name is not found in the workbook.
 */
export const getSheetDataByName = (
  workbook: XLSX.WorkBook,
  sheetName: string
) => {
  const sheetId = workbook.SheetNames.findIndex((name) => name === sheetName);
  const sheet = workbook.Sheets[workbook.SheetNames[sheetId]];
  return sheet;
};

/**
 * Retrieves the data of a specific sheet from a workbook by its sheet index.
 *
 * @param {XLSX.WorkBook} workbook - The workbook object containing multiple sheets.
 * @param {number} sheetId - The index of the sheet to retrieve.
 * @returns {XLSX.WorkSheet} The sheet data corresponding to the specified sheet index.
 * @throws {Error} If the sheet index is out of bounds or the workbook has no sheets.
 */
export const getSheetDataById = (workbook: XLSX.WorkBook, sheetId: number) => {
  const sheet = workbook.Sheets[workbook.SheetNames[sheetId]];
  return sheet;
};

/**
 * Converts an Excel worksheet to a JSON array.
 *
 * @param {XLSX.WorkSheet} sheet - The Excel worksheet to convert
 * @param {XLSX.Sheet2JSONOpts} [options] - Optional parameters to customize the conversion:
 *   - blankrows: Whether to include blank rows (default: false)
 *   - raw: Whether to return raw values vs formatted values (default: true)
 *   - Other options supported by XLSX.utils.sheet_to_json()
 * @returns {Array} A JSON array representing the worksheet data, with each element
 *                  corresponding to a row in the worksheet
 */
export const sheetToJson = (
  sheet: XLSX.WorkSheet,
  options?: XLSX.Sheet2JSONOpts
) => {
  const defaultOptions: XLSX.Sheet2JSONOpts = {
    blankrows: false, // Skip empty rows
    raw: true, // Return raw values
    defval: null, // Default value for empty cells
    rawNumbers: true, // Keep numbers as raw strings
  };
  return XLSX.utils.sheet_to_json(sheet, { ...defaultOptions, ...options });
};

/**
 * Removes the first N rows from the given worksheet by modifying the sheet's reference range.
 *
 * @param {XLSX.WorkSheet} sheet - The worksheet from which rows will be removed.
 * @param {number} n - The number of rows to remove from the top of the worksheet.
 * @throws {Error} If the sheet is empty or has no reference range defined.
 * @returns {XLSX.WorkSheet} The modified worksheet with the first N rows removed.
 *
 * @remarks
 * This function:
 * - Modifies the worksheet's reference range (!ref) to exclude the first N rows
 * - Does not actually delete the row data, just updates the visible range
 * - Returns the same worksheet object that was passed in
 * - Preserves all other worksheet properties and cell data
 */
export const removeFirstNRow = (sheet: XLSX.WorkSheet, n: number) => {
  if (!sheet["!ref"]) {
    throw new Error("Sheet is empty");
  }
  const range = XLSX.utils.decode_range(sheet["!ref"]);
  range.s.r = n;
  sheet["!ref"] = XLSX.utils.encode_range(range);
  return sheet;
};

/**
 * Creates an Excel worksheet from a 2D array of data with optional cell merges.
 *
 * @param {(string | XLSX.CellObject)[][]} data - 2D array containing the worksheet data. Each inner array represents
 *                           a row, and each element represents a cell value or cell object.
 * @param {SheetData["merges"]} merges - Optional array of cell ranges to merge in the worksheet.
 *                                       Each range specifies start and end cells to merge.
 * @returns {XLSX.WorkSheet} A new worksheet containing the formatted data with:
 *                          - Proper handling of line breaks in cell values
 *                          - Cell merges applied if specified
 *                          - Auto-sized columns (25 characters width)
 *                          - Dynamic row heights based on content (40pt for wrapped text, 20pt standard)
 *                          - Hidden recalculation formula to force Excel updates
 */
export const createWorksheet = (
  data: (string | XLSX.CellObject)[][],
  merges?: SheetData["merges"]
) => {
  const ws = XLSX.utils.aoa_to_sheet([]);

  // Process each row and cell to handle line breaks
  data.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });

      // If it's already a cell object, use it as is
      if (cell && typeof cell === "object" && "v" in cell) {
        ws[cellRef] = cell;
      }
      // If it's a string with newlines, convert to cell object
      else if (typeof cell === "string" && cell.includes("\n")) {
        ws[cellRef] = createCellWithLineBreaks(cell);
      }
      // Otherwise, just set the value
      else {
        ws[cellRef] = { v: cell };
      }
    });
  });

  // Set the ref attribute
  if (data.length > 0 && data[0].length > 0) {
    ws["!ref"] = XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: {
        r: data.length - 1,
        c: Math.max(...data.map((row) => row.length)) - 1,
      },
    });
  }

  // Apply merges if provided
  if (merges) {
    ws["!merges"] = merges;
  }

  // Set explicit column widths
  ws["!cols"] = [];
  for (let i = 0; i < (data[0]?.length || 0); i++) {
    // Column with wrapped text should be wider
    ws["!cols"].push({ wch: 25 });
  }

  // Set explicit row heights for any row containing wrapped text
  ws["!rows"] = [];
  for (let i = 0; i < data.length; i++) {
    const hasWrappedText = data[i].some(
      (cell) => typeof cell === "string" && cell.includes("\n")
    );

    if (hasWrappedText) {
      ws["!rows"][i] = { hpt: 40 }; // Taller rows for wrapped text
    } else {
      ws["!rows"][i] = { hpt: 20 }; // Standard height
    }
  }

  // Add a hidden cell with a formula that forces Excel to recalculate
  const hiddenCellRef = XLSX.utils.encode_cell({ r: 0, c: 50 });
  ws[hiddenCellRef] = { f: 'REPLACE("a","a","a")', t: "f", h: "" };

  return ws;
};

export interface SheetData {
  // Numbers are written as numeric cells
  rows: (string | number | XLSX.CellObject)[][];
  merges?: XLSX.Range[];
}

/**
 * Generates an Excel workbook with multiple sheets from provided data.
 *
 * @param {Record<string, SheetData>} data - Object mapping sheet names to their data
 * @returns {Promise<Blob>} Excel file as a Blob
 *
 * @remarks
 * This function:
 * - Creates a new Excel workbook using ExcelJS
 * - For each sheet:
 *   - Gives every column the same width (37)
 *   - Adds rows with proper text wrapping and height adjustment
 *   - Applies any cell merges specified
 *   - Styles every cell in Monbo's Excel look
 * - Configures text wrapping and vertical alignment for all cells
 * - Adjusts row heights based on content (taller for wrapped text)
 *
 * @example
 * const sheetData = {
 *   "Sheet1": {
 *     rows: [["Header1", "Header2"], ["Data1", "Data2"]],
 *     merges: [{s: {r: 0, c: 0}, e: {r: 0, c: 1}}]
 *   }
 * };
 * const excelBlob = await generateExcel(sheetData);
 */
export const generateExcel = async (data: Record<string, SheetData>) => {
  const workbook = new ExcelJS.Workbook();

  Object.entries(data).forEach(([sheetName, sheetData]) => {
    const worksheet = workbook.addWorksheet(sheetName);

    // The widest row: rows 1 and 3 are shorter than row 2 when the download adds
    // a column per layer.
    const width = sheetData.rows.reduce(
      (wide, row) => Math.max(wide, row.length),
      0
    );
    worksheet.columns = Array.from({ length: width }, () => ({ width: 37 }));

    // Add rows
    sheetData.rows.forEach((row, idx) => {
      const excelRow = worksheet.addRow(row);

      // Set row height (in points)
      const hasWrappedText = row.some(
        (cell) => typeof cell === "string" && cell.includes("\n")
      );
      excelRow.height = hasWrappedText ? 25 : 16; // Taller rows for wrapped text

      for (let i = 0; i < row.length; i++) {
        const cell = worksheet.getCell(idx + 1, i + 1);

        cell.alignment = {
          wrapText: true,
          vertical: "top",
        };
      }
      // Commit the changes to ensure they're applied
      excelRow.commit();
    });

    // Apply merges if any
    if (sheetData.merges) {
      sheetData.merges.forEach((merge) => {
        worksheet.mergeCells(
          merge.s.r + 1,
          merge.s.c + 1,
          merge.e.r + 1,
          merge.e.c + 1
        );
      });
    }

    // The look goes on AFTER the rows are created and merged, so no other operation
    // overwrites it. It spans the widest row, so the short rows' last cells get it too.
    sheetData.rows.forEach((_, idx) => {
      for (let col = 1; col <= width; col++) {
        styleSheetCell(worksheet.getCell(idx + 1, col), idx + 1);
      }
      if (idx < TEMPLATE_ROW_HEIGHTS.length) {
        worksheet.getRow(idx + 1).height = TEMPLATE_ROW_HEIGHTS[idx];
      }
      worksheet.getRow(idx + 1).commit();
    });
  });

  // Write to buffer and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return blob;
};

/**
 * The upload templates' columns (row 2), in order, as internal keys. The Excel
 * exports write farms in this order under the templates' headers, so they can be
 * uploaded again; a test checks it against the template files.
 */
export const TEMPLATE_COLUMNS = [
  "id",
  "producerName",
  "productionDate",
  "productionDateEnd",
  "productionQuantity",
  "productionQuantityUnit",
  "region",
  "coordinatesFormat",
  "geometryType",
  "farmCoordinates",
  "area",
  "cropType",
  "association",
  "documentName1",
  "documentUrl1",
  "documentName2",
  "documentUrl2",
  "documentName3",
  "documentUrl3",
] as const;

export type TemplateColumn = (typeof TEMPLATE_COLUMNS)[number];

// The columns that place a farm. A geo file's geometry replaces them.
export const COORDINATE_COLUMNS = [
  "coordinatesFormat",
  "geometryType",
  "farmCoordinates",
];

/** Mandatory attributes of an Excel that carries the farms' coordinates. */
export const EXCEL_MANDATORY_HEADERS: string[] = [
  "producerName",
  "productionDate",
  "productionQuantity",
  "productionQuantityUnit",
  ...COORDINATE_COLUMNS,
  "cropType",
];

/** Mandatory attributes of an Excel whose farms are placed by a polygons file:
 * the coordinates come from the file, and the ID joins each row to its polygon. */
export const GEO_FILE_EXCEL_MANDATORY_HEADERS: string[] = [
  "id",
  ...EXCEL_MANDATORY_HEADERS.filter(
    (header) => !COORDINATE_COLUMNS.includes(header)
  ),
];

/**
 * The columns a file must have for a country's fields: the variant's core columns
 * plus the columns of each enabled required builtin field and `attr:<key>` of each
 * custom one. Without the fields, the default configuration's mandatory columns.
 */
export const mandatoryColumns = (
  fields: readonly UploadField[] | null,
  variant: TemplateVariant
): string[] => {
  if (!fields)
    return [
      ...(variant === "geo"
        ? GEO_FILE_EXCEL_MANDATORY_HEADERS
        : EXCEL_MANDATORY_HEADERS),
    ];
  const columns: string[] = [...mandatoryCoreColumns(variant)];
  fields.forEach((field) => {
    if (!field.enabled || !field.required) return;
    if (field.kind === "builtin") columns.push(...FIELD_COLUMNS[field.id]);
    if (field.kind === "custom") columns.push(CUSTOM_PREFIX + field.id);
  });
  return columns;
};

interface ValidateDataParams {
  data: Record<string, string | number | null>[];
  /** The file row of each of `data`; without it, the rows follow each other from
   * row 4. */
  rowNumbers?: number[];
  mandatoryHeaders: string[];
  t: TFunction<"translation", undefined>;
  language: string;
}

/**
 * Validates the provided data against mandatory headers and performs data validation checks.
 *
 * @param {Object} params - The parameters for the validation function.
 * @param {Array<Object>} params.data - The data to be validated, where each object represents a row.
 * @param {Array<string>} params.mandatoryHeaders - The list of mandatory headers that must be present and non-empty in each row.
 * @param {Function} params.t - Translation function for error messages.
 * @param {string} params.language - The language code ('en' or 'es') to be used for validation messages.
 * @returns {string[][]} The error messages found in each row, in the order of `data`.
 *
 * @remarks
 * This function performs the following validations:
 * - Checks that all mandatory headers have non-empty values
 * - Validates farm coordinates are in the format [(x1,y1), (x2,y2), ...]
 *
 * Row numbers in error messages account for the 3 header rows in the template.
 */
export const validateRows = ({
  data,
  rowNumbers,
  mandatoryHeaders,
  t,
  language,
}: ValidateDataParams): string[][] =>
  data.map((row, idx) => {
    const errorMessages: string[] = [];
    const rowIdx = rowNumbers?.[idx] ?? idx + 4; // Without rowNumbers, the rows follow each other from row 4, after the 3 header rows
    // Check if all mandatory headers are present in each row
    mandatoryHeaders.forEach((header) => {
      if (!row[header]) {
        const errorMsg = t("common:parseFileError:mandatoryDataMissing", {
          header: headerKeywordsMappings[header][language === "es" ? 0 : 1],
          row: rowIdx,
        });
        errorMessages.push(errorMsg);
      }
    });

    const start = readProductionDay(row["productionDate"]);
    const end = readProductionDay(row["productionDateEnd"]);
    if (row["productionDate"] && !start) {
      errorMessages.push(
        t("common:parseFileError:invalidProductionDate", {
          row: rowIdx,
          value: String(row["productionDate"]),
          ...AS_TEXT,
        })
      );
    }
    if (row["productionDateEnd"] && !end) {
      errorMessages.push(
        t("common:parseFileError:invalidProductionDateEnd", {
          row: rowIdx,
          value: String(row["productionDateEnd"]),
          ...AS_TEXT,
        })
      );
    }
    if (start && end && end < start) {
      errorMessages.push(t("common:parseFileError:productionDateRange", { row: rowIdx }));
    }

    // Check if coordinates format is valid
    const validCoordinatesFormats = ["WKT", "GeoJSON"];
    if (
      row["coordinatesFormat"] &&
      !validCoordinatesFormats.includes(row["coordinatesFormat"] as string)
    ) {
      const errorMsg = t("common:parseFileError:invalidCoordinatesFormat", {
        row: rowIdx,
      });
      errorMessages.push(errorMsg);
    }

    // Check if geometry type is valid
    // "Polygon" and "MultiPolygon" are interchangeable: the coordinates tell which
    const validGeometryTypes = ["Point", "Polygon", "MultiPolygon"];
    if (
      row["geometryType"] &&
      !validGeometryTypes.includes(row["geometryType"] as string)
    ) {
      const errorMsg = t("common:parseFileError:invalidGeometryType", {
        row: rowIdx,
      });
      errorMessages.push(errorMsg);
    }

    // Check if coordinates are valid based on format and geometry type
    if (
      row["geometryType"] &&
      "farmCoordinates" in row &&
      typeof row["farmCoordinates"] === "string"
    ) {
      const coordinatesFormat = row["coordinatesFormat"] as string;
      const geometryType = row["geometryType"] as string;
      const coordinates = row["farmCoordinates"] as string;

      let isValidCoordinates = false;

      if (coordinatesFormat === "WKT") {
        isValidCoordinates = validateWKTCoordinates(coordinates);
      } else if (coordinatesFormat === "GeoJSON") {
        if (geometryType === "Point") {
          isValidCoordinates = validateGeoJSONPointCoordinates(coordinates);
        } else if (
          geometryType === "Polygon" ||
          geometryType === "MultiPolygon"
        ) {
          isValidCoordinates =
            validateGeoJSONPolygonCoordinates(coordinates) ||
            validateGeoJSONMultiPolygonCoordinates(coordinates);
        }
      }

      if (!isValidCoordinates) {
        const errorMsg = t("common:parseFileError:invalidCoordinates", {
          row: rowIdx,
        });
        errorMessages.push(errorMsg);
      } else if (hasOpenRing(coordinatesFormat, coordinates)) {
        errorMessages.push(t("common:parseFileError:openRing", { row: rowIdx }));
      }
    }
    return errorMessages;
  });

export const validateData = (params: ValidateDataParams): string[] =>
  validateRows(params).flat();

/** No sheet of the Excel has text in any cell. */
export class EmptyExcelError extends Error {}

/** The first sheet, the only one read, has no text, but another one does. */
export class EmptyFirstSheetError extends Error {}

const isBlankSheet = (sheet: XLSX.WorkSheet): boolean =>
  !sheet["!ref"] ||
  Object.entries(sheet).every(
    ([address, cell]) =>
      address.startsWith("!") || String(cell?.v ?? "").trim() === ""
  );

// SheetJS numbers rows from 0 and the template's example is its row 3.
const EXAMPLE_ROW_NUM = 2;

/**
 * Parses an Excel worksheet to extract headers and data.
 *
 * @param {XLSX.WorkSheet} worksheet - The Excel worksheet to parse
 * @returns {{
 *   data: Record<string, string>[],
 *   headers: string[],
 *   rowNumbers: number[],
 *   exampleRow: Record<string, string> | null
 * }} An object containing:
 *   - data: Array of records representing the farms, from row 4 on
 *   - headers: Array of header strings from row 2 of the worksheet
 *   - rowNumbers: The file row of each record of `data`
 *   - exampleRow: Row 3, which is never read as a farm
 *
 * @remarks
 * This function:
 * - Extracts headers from row 2 (index 1) of the worksheet
 * - Reads the 3 header rows over the sheet's whole width
 * - Drops row 3 by its position, whatever it holds, and returns it as `exampleRow`
 * - Returns the rest as an array of records, each with its row in the file
 * - Headers are taken from row 2 specifically, rows 1 and 3 are ignored
 */
const parseExcelData = (
  worksheet: XLSX.WorkSheet
): {
  data: Record<string, string>[];
  headers: string[];
  /** The file row of each of `data` */
  rowNumbers: number[];
  /** Row 3, which is never read as a farm */
  exampleRow: Record<string, string> | null;
} => {
  if (!worksheet["!ref"]) throw new Error("Sheet is empty");
  const { s: start, e: end } = XLSX.utils.decode_range(worksheet["!ref"]);
  const headersData = sheetToJson(worksheet, {
    range: XLSX.utils.encode_range({
      s: { r: 0, c: start.c },
      e: { r: 2, c: end.c },
    }),
    header: 1,
  });

  const headers = (headersData[1] ?? []) as string[];

  // Get all data
  const dataSheet = removeFirstNRow(worksheet, 1);
  const rows = sheetToJson(dataSheet) as (Record<string, string> & {
    __rowNum__: number;
  })[];
  const farms = rows.filter((row) => row.__rowNum__ !== EXAMPLE_ROW_NUM);
  return {
    data: farms,
    headers,
    rowNumbers: farms.map((row) => row.__rowNum__ + 1),
    exampleRow: rows.find((row) => row.__rowNum__ === EXAMPLE_ROW_NUM) ?? null,
  };
};

type MappedData = Record<string, unknown> & {
  documents: { name: string; url: string }[];
  attributes?: Record<string, string | number>;
};

/** The columns of a disabled builtin field: its values are dropped from every row. */
const disabledColumns = (fields: readonly UploadField[] | null): Set<string> =>
  new Set(
    (fields ?? []).flatMap((field) =>
      field.kind === "builtin" && !field.enabled ? FIELD_COLUMNS[field.id] : []
    )
  );

export interface LoadExcelFileReturn {
  data: MappedData[];
  errorMessages: string[];
  /** What is wrong with each row of `data`, in the same order */
  rowProblems: RowProblems[];
  /** Rows with their coordinates filled in, even when the column is ignored */
  rowsWithCoordinates: number;
  /** What is wrong with the whole file: a required column it doesn't have */
  fileErrors: string[];
  /** The file row of each of `data` */
  rowNumbers: number[];
  /** What to tell the user about the file without blocking it */
  notices: string[];
}

export interface LoadExcelFileOptions {
  /** The selected country's upload fields; null when they couldn't be loaded, and
   * then only the core columns are required and no custom column is read. */
  fields?: readonly UploadField[] | null;
  /** The template the file follows: with coordinates, or with the ID and no
   * coordinates. */
  variant?: TemplateVariant;
  /** Attributes dropped from every row before validating it, e.g. the coordinate
   * columns when a polygons file gives the geometry. */
  ignoredColumns?: string[];
}

/**
 * Loads and processes farm data from an Excel file.
 *
 * @param {File} file - The Excel file to process
 * @param {TFunction} t - Translation function for error messages
 * @param {string} language - Current language code for translations
 * @param {string | null} selectedCountry - The analysis country
 * @param {LoadExcelFileOptions} options - The country's fields, the template
 *   variant and the attributes to ignore
 * @returns {Promise<LoadExcelFileReturn>} Object containing:
 *   - data: Array of processed farm records with consolidated document data
 *   - errorMessages: Array of validation error messages, the file's first
 *   - fileErrors: The required columns the file doesn't have
 *   - rowProblems: The problems of each row, in the order of data
 *   - rowsWithCoordinates: How many rows have their coordinates filled in
 *   - rowNumbers: The file row of each of data
 *   - notices: What to tell the user without blocking the file
 *
 * @remarks
 * This function:
 * - Reads the Excel file and extracts data from first sheet
 * - Maps Excel headers to internal data structure using headerKeywordsMappings
 * - Processes special fields:
 *   - Trims string values and converts empty strings to null
 *   - Converts numeric IDs to strings
 *   - Converts production dates to ISO strings
 *   - Consolidates document fields into a documents array
 * - Flags each row of an older template whose country column names another
 *   country than the selected one
 * - Validates mandatory fields of every row and returns any validation errors,
 *   by row
 *
 * @throws {EmptyExcelError} If every sheet is blank
 * @throws {EmptyFirstSheetError} If the first sheet is blank and another isn't
 * @throws {Error} If the file can't be opened as an Excel
 *
 * @example
 * const result = await loadExcelFileFarmsData(file, t, 'en', 'CO');
 * if (result.errorMessages.length > 0) {
 *   // Handle validation errors
 * } else {
 *   // Process result.data
 * }
 */
export const loadExcelFileFarmsData = async (
  file: File,
  t: TFunction<"translation", undefined>,
  language: string,
  // The analysis country: every farm gets it, so a file can't list another one.
  selectedCountry: string | null,
  {
    fields = null,
    variant = "coordinates",
    ignoredColumns = [],
  }: LoadExcelFileOptions = {}
): Promise<LoadExcelFileReturn> => {
  const excel = await readExcel(file);
  const worksheet = getSheetDataById(excel, 0);
  if (isBlankSheet(worksheet)) {
    throw Object.values(excel.Sheets).every(isBlankSheet)
      ? new EmptyExcelError("Every sheet is empty")
      : new EmptyFirstSheetError("The first sheet is empty");
  }
  const { data, headers, rowNumbers, exampleRow } = parseExcelData(worksheet);

  // Create a mapping from Excel header to our internal key
  const matchHeader = headerMatcher(fields);
  const headerToKeyMap: Record<string, string> = {};
  const presentColumns = new Set<string>();
  headers.forEach((incomingHeader) => {
    if (!incomingHeader) return;
    const internalKey = matchHeader(incomingHeader);
    if (internalKey) {
      headerToKeyMap[incomingHeader] = internalKey;
      presentColumns.add(internalKey);
    }
  });
  const dropped = disabledColumns(fields);
  const customFields = new Map<string, CustomUploadField>(
    (fields ?? []).flatMap((field) =>
      field.kind === "custom" && field.enabled
        ? [[CUSTOM_PREFIX + field.id, field] as const]
        : []
    )
  );
  const lang = language === "es" ? "es" : "en";
  const fieldFor = (column: string) =>
    column.startsWith(CUSTOM_PREFIX)
      ? customFields.get(column)
      : fields?.find(
          (field) =>
            field.kind !== "custom" &&
            FIELD_COLUMNS[field.id].length === 1 &&
            FIELD_COLUMNS[field.id][0] === column
        );
  const missingDataMessage = (header: string, row: number) =>
    t("common:parseFileError:mandatoryDataMissing", { header, row });
  const columnHeader = (column: string) =>
    fieldFor(column)?.label[lang] ??
    t(`common:uploadTemplate:columns:${column}`);

  // A required column the file doesn't have is one error of the file, not one per row
  const required = mandatoryColumns(fields, variant);
  const missingColumns = required.filter((column) =>
    column === "documentUrl1"
      ? !["documentUrl1", "documentUrl2", "documentUrl3"].some((key) =>
          presentColumns.has(key)
        )
      : !presentColumns.has(column)
  );
  const fileErrors = missingColumns.map((column) =>
    t("common:parseFileError:missingColumn", {
      column: columnHeader(column),
      ...AS_TEXT,
    })
  );
  const isFieldColumn = (column: string) =>
    column.startsWith(CUSTOM_PREFIX) ||
    column === "region" ||
    column === "association";
  const mandatoryHeaders = required.filter(
    (column) => !isFieldColumn(column) && !missingColumns.includes(column)
  );
  const fieldColumns = required.filter(
    (column) => isFieldColumn(column) && !missingColumns.includes(column)
  );

  let rowsWithCoordinates = 0;
  const customProblems: string[][] = [];
  // Remapping data based on header keywords
  const mappedData: MappedData[] = data.map((row, index) => {
    const newRow: MappedData = {
      documents: [] as MappedData["documents"],
    };
    const customCells: Record<string, unknown> = {};

    // Apply mapping to current row
    Object.entries(row).forEach(([excelHeader, value]) => {
      const internalKey = headerToKeyMap[excelHeader];
      if (internalKey?.startsWith(CUSTOM_PREFIX)) {
        customCells[internalKey] = value;
      } else if (internalKey && !dropped.has(internalKey)) {
        newRow[internalKey] = value as string;

        // Trim the value if it's a string
        if (typeof newRow[internalKey] === "string") {
          newRow[internalKey] = newRow[internalKey].trim();
        }

        // If the value is an empty string, set it to null
        if (newRow[internalKey] === "") {
          newRow[internalKey] = null;
        }
      }
    });

    // Convert id to string if it's a number
    if (typeof newRow.id === "number") {
      newRow.id = newRow.id.toString();
    }

    if (newRow.farmCoordinates) rowsWithCoordinates++;
    ignoredColumns.forEach((column) => delete newRow[column]);

    // A date cell arrives as a Date. A date that can't be read stays as written,
    // so validateRows can quote it.
    ["productionDate", "productionDateEnd"].forEach((key) => {
      const value = newRow[key];
      if (value !== null && value !== undefined) {
        newRow[key] = readProductionDay(value) ?? String(value);
      }
    });

    const rowNumber = rowNumbers[index];
    const customValues: Record<string, string | number> = {};
    const problems: string[] = CORE_NUMBER_COLUMNS.flatMap((key) => {
      const message = isAmbiguousNumber(newRow[key])
        ? "common:parseFileError:ambiguousNumber"
        : isInvalidCoreNumber(newRow[key], language)
          ? "common:parseFileError:invalidNumber"
          : isOutOfRangeCoreNumber(newRow[key], language)
            ? "common:parseFileError:outOfRangeNumber"
            : null;
      return message
        ? [
            t(message, {
              field: columnHeader(key),
              value: echoFieldValue(newRow[key]),
              row: rowNumber,
              ...AS_TEXT,
            }),
          ]
        : [];
    });
    customFields.forEach((field, column) => {
      const cell = customCells[column];
      const read = readCustomValue(cell, field.type, language);
      const label = field.label[lang];
      if (read.kind === "value") {
        customValues[field.id] = read.value;
      } else if (read.kind === "empty") {
        if (fieldColumns.includes(column))
          problems.push(missingDataMessage(label, rowNumber));
      } else if (read.kind === "tooLong") {
        problems.push(
          t("common:parseFileError:fieldTooLong", {
            field: label,
            max: read.max,
            row: rowNumber,
            ...AS_TEXT,
          })
        );
      } else if (read.kind === "ambiguous") {
        problems.push(
          t("common:parseFileError:ambiguousNumber", {
            field: label,
            value: echoFieldValue(cell),
            row: rowNumber,
            ...AS_TEXT,
          })
        );
      } else {
        problems.push(
          t(
            field.type === "number"
              ? "common:parseFileError:invalidNumber"
              : "common:parseFileError:invalidFieldValue",
            {
              field: label,
              value: echoFieldValue(cell),
              row: rowNumber,
              ...AS_TEXT,
            }
          )
        );
      }
    });
    if (Object.keys(customValues).length > 0) newRow.attributes = customValues;
    customProblems.push(problems);

    return newRow;
  });

  // Consolidate the documents into an array
  mappedData.forEach((row) => {
    row.documents = [];
    if (row.documentUrl1) {
      row.documents.push({
        name: (row.documentName1 as string) ?? "",
        url: row.documentUrl1 as string,
      });
    }
    if (row.documentUrl2) {
      row.documents.push({
        name: (row.documentName2 as string) ?? "",
        url: row.documentUrl2 as string,
      });
    }
    if (row.documentUrl3) {
      row.documents.push({
        name: (row.documentName3 as string) ?? "",
        url: row.documentUrl3 as string,
      });
    }
    delete row.documentName1;
    delete row.documentUrl1;
    delete row.documentName2;
    delete row.documentUrl2;
    delete row.documentName3;
    delete row.documentUrl3;
  });

  // An older template's country column must agree with the selected country,
  // which every farm gets: otherwise the report would state the wrong country.
  const countryName = (code: string) =>
    getCountryName(code, language === "en" ? "en" : "es") ?? code;
  const otherCountries = mappedData.map((row) => {
    const code = (row.country as string | null | undefined)?.toUpperCase();
    return code && code !== selectedCountry ? code : null;
  });
  mappedData.forEach((row) => delete row.country);

  const validationErrors = validateRows({
    data: mappedData as Record<string, string | number | null>[],
    rowNumbers,
    mandatoryHeaders,
    t,
    language,
  });
  const pairedErrors = mappedData.map((row, index) =>
    pairedMissingColumns(row)
      .filter((column) => !mandatoryHeaders.includes(column))
      .map((column) =>
        t("common:parseFileError:mandatoryDataMissing", {
          header: headerKeywordsMappings[column][language === "es" ? 0 : 1],
          row: rowNumbers[index],
        })
      )
  );
  // The required builtin fields, which the core check above doesn't know
  const builtinErrors = mappedData.map((row, index) =>
    fieldColumns.flatMap((column) => {
      if (column.startsWith(CUSTOM_PREFIX)) return [];
      const filled =
        column === "documentUrl1" ? row.documents.length > 0 : !!row[column];
      return filled ? [] : [missingDataMessage(columnHeader(column), rowNumbers[index])];
    })
  );
  const rowProblems: RowProblems[] = mappedData.map((_, index) => {
    const code = otherCountries[index];
    return {
      otherCountry: code
        ? t("common:parseFileError:otherCountry", {
            countries: countryName(code),
            country: selectedCountry ? countryName(selectedCountry) : "",
          })
        : null,
      errors: [
        ...validationErrors[index],
        ...pairedErrors[index],
        ...builtinErrors[index],
        ...customProblems[index],
      ],
      missing: [],
    };
  });

  // A farm on row 3 isn't read: a date the template's example never has gives it
  // away, or without a date column, an ID that isn't one of the templates' examples
  const dateHeader = Object.keys(headerToKeyMap).find(
    (header) => headerToKeyMap[header] === "productionDate"
  );
  const idHeader = Object.keys(headerToKeyMap).find(
    (header) => headerToKeyMap[header] === "id"
  );
  const exampleIds = new Set(
    (["es", "en"] as const).flatMap((lng) =>
      ["id", "idGeo"].map((key) =>
        normalizeHeader(t(`common:uploadTemplate:examples:${key}`, { lng }))
      )
    )
  );
  const isFarmId = (cell: unknown) =>
    cell !== null &&
    cell !== undefined &&
    String(cell).trim() !== "" &&
    !exampleIds.has(normalizeHeader(String(cell)));
  const idLooksLikeFarm = !dateHeader && !!idHeader && isFarmId(exampleRow?.[idHeader]);
  const exampleIsFarm =
    exampleRow &&
    (dateHeader ? readProductionDay(exampleRow[dateHeader]) : idLooksLikeFarm);
  const notices = exampleIsFarm ? [t("common:farmsUpload:exampleRowFarm")] : [];

  return {
    data: mappedData,
    errorMessages: [...fileErrors, ...problemMessages(rowProblems)],
    rowProblems,
    rowsWithCoordinates,
    fileErrors,
    rowNumbers,
    notices,
  };
};
