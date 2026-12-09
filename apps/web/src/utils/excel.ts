import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import { TFunction } from "i18next";
import { uniq } from "lodash";
import { getCountryName } from "@/utils/countries";
import { AS_TEXT } from "@/utils/asText";
import { readProductionDay } from "@/utils/productionDate";
import { RowProblems, problemMessages } from "@/utils/rowProblems";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import { FIELD_COLUMNS } from "@/utils/uploadFields";
import { mandatoryCoreColumns, type TemplateVariant } from "@/utils/uploadTemplate";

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
      const binaryStr = event.target?.result;
      const workbook = XLSX.read(binaryStr, {
        type: "binary",
        cellDates: true,
        raw: true, // To prevent type conversion
        cellText: true, // To get raw text values
      });

      resolve(workbook);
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
 *   - Sets consistent column widths (30 for first 20 columns)
 *   - Adds rows with proper text wrapping and height adjustment
 *   - Applies any cell merges specified
 *   - Makes first two rows bold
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

    // Set column widths for first 20 columns
    worksheet.columns = Array(20)
      .fill(null)
      .map(() => ({
        width: 30,
      }));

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

    // Apply bold formatting AFTER all rows are created and merged
    // This ensures it doesn't get overwritten by any other operations
    for (let rowIndex = 1; rowIndex <= 2; rowIndex++) {
      const row = worksheet.getRow(rowIndex);
      row.eachCell({ includeEmpty: true }, (cell) => {
        // Create a completely new font object
        cell.font = {
          bold: true,
          name: "Calibri",
          size: 12,
          color: { argb: "000000" },
        };
      });
      row.commit();
    }
  });

  // Write to buffer and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return blob;
};

const headerKeywordsMappings: Record<string, string[]> = {
  // attribute: [es-header, en-header]
  id: ["id", "id"],
  producerName: ["nombre productor", "producer name"],
  productionDate: ["fecha producción", "production date"],
  productionDateEnd: ["fecha fin producción", "production end date"],
  productionQuantity: ["cantidad producción", "production quantity"],
  productionQuantityUnit: [
    "unidad cantidad producción",
    "production measurement unit",
  ],
  region: ["región", "region"],
  // Only in older templates. Checked against the selected country (see
  // loadExcelFileFarmsData), never used as the farm's country.
  country: ["país", "country"],
  coordinatesFormat: ["formato coordenadas", "coordinates format"],
  geometryType: ["tipo geometría", "geometry type"],
  farmCoordinates: ["coordenadas finca", "land coordinates"],
  area: ["superficie [hectáreas]", "area [hectares]"],
  cropType: ["tipo de cultivo", "crop type"],
  association: ["asociación", "cooperative"],
  documentName1: ["nombre documento 1", "document name 1"],
  documentUrl1: ["enlace documento 1", "document link 1"],
  documentName2: ["nombre documento 2", "document name 2"],
  documentUrl2: ["enlace documento 2", "document link 2"],
  documentName3: ["nombre documento 3", "document name 3"],
  documentUrl3: ["enlace documento 3", "document link 3"],
};

/** Prefix of the internal key of a custom field's column: `attr:<field key>`. */
const CUSTOM_PREFIX = "attr:";

const normalizeHeader = (name: string) =>
  name.toLowerCase().trim().replace(/\s+/g, " ");

/**
 * Maps a header to the internal key of its column, or undefined. A header is known
 * by today's fixed es/en names (always, so older templates keep working), by the
 * current labels of the region and association fields, and by a custom field's key
 * or labels; the first claim on a name wins. A header may hold both languages, one
 * per line.
 */
export const headerMatcher = (
  fields: readonly UploadField[] | null
): ((header: string) => string | undefined) => {
  const columnOf = new Map<string, string>();
  const claim = (name: string, column: string) => {
    const normalized = normalizeHeader(name);
    if (normalized && !columnOf.has(normalized)) columnOf.set(normalized, column);
  };
  Object.entries(headerKeywordsMappings).forEach(([column, names]) =>
    names.forEach((name) => claim(name, column))
  );
  fields?.forEach((field) => {
    if (
      field.kind === "builtin" &&
      (field.id === "region" || field.id === "association")
    ) {
      claim(field.label.es, field.id);
      claim(field.label.en, field.id);
    }
  });
  fields?.forEach((field) => {
    if (field.kind !== "custom") return;
    const column = CUSTOM_PREFIX + field.id;
    claim(field.id, column);
    claim(field.label.es, column);
    claim(field.label.en, column);
  });
  return (header) => {
    for (const part of String(header).split(/\r?\n/)) {
      const column = columnOf.get(normalizeHeader(part));
      if (column) return column;
    }
    return undefined;
  };
};

/** The internal key a template header maps to, or undefined if none. */
export const getHeaderKey = (header: string): string | undefined =>
  headerMatcher(null)(header);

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

export type GeoAttributeKey =
  | "id"
  | "producerName"
  | "productionDate"
  | "productionDateEnd"
  | "productionQuantity"
  | "productionQuantityUnit"
  | "cropType"
  | "area"
  | "region"
  | "association"
  | "country";

export interface GeoAttributeNames {
  // The names shown to users: for GeoJSON/KML/KMZ, and for Shapefiles, whose
  // field names are at most 10 characters.
  geoFile: string;
  shapefile: string;
  // Other accepted names, e.g. the EUDR GeoJSON's and Monbo's own GeoJSON export's.
  // The template's es/en headers are accepted too.
  aliases: string[];
  mandatory: boolean;
}

/**
 * The attributes a geo file's features are read from, like headerKeywordsMappings
 * for the Excel template's columns. Names are matched ignoring case and surrounding
 * spaces; when several are present, the first one with a value wins, in this order.
 * A GeoJSON exported by Monbo (download.ts::getRowCommonDataAsObject) uses these
 * names, so it can be uploaded again as is.
 */
export const geoAttributeMappings: Record<GeoAttributeKey, GeoAttributeNames> = {
  id: { geoFile: "id", shapefile: "ID", aliases: [], mandatory: false },
  producerName: {
    geoFile: "producerName",
    shapefile: "PRODUCTOR",
    aliases: ["ProducerName"],
    mandatory: true,
  },
  productionDate: {
    geoFile: "productionDate",
    shapefile: "FECHA_PROD",
    aliases: [],
    mandatory: true,
  },
  // Optional: without it the farm has a single date.
  productionDateEnd: {
    geoFile: "productionDateEnd",
    shapefile: "FECHA_FIN",
    aliases: [],
    mandatory: false,
  },
  productionQuantity: {
    geoFile: "productionQuantity",
    shapefile: "CANTIDAD",
    aliases: ["production"],
    mandatory: true,
  },
  productionQuantityUnit: {
    geoFile: "productionQuantityUnit",
    shapefile: "UNIDAD",
    aliases: [],
    mandatory: true,
  },
  cropType: {
    geoFile: "cropType",
    shapefile: "CULTIVO",
    aliases: [],
    mandatory: true,
  },
  // Hectares. Monbo's GeoJSON export writes Area "0": that counts as missing.
  area: {
    geoFile: "area",
    shapefile: "AREA_HA",
    aliases: ["Area"],
    mandatory: false,
  },
  region: { geoFile: "region", shapefile: "REGION", aliases: [], mandatory: false },
  association: {
    geoFile: "association",
    shapefile: "ASOCIACION",
    aliases: [],
    mandatory: false,
  },
  // ISO 3166-1 alpha-2, as the EUDR GeoJSON's ProducerCountry. Only checked against
  // the selected country, never used as the farm's country.
  country: {
    geoFile: "ProducerCountry",
    shapefile: "PAIS",
    aliases: [],
    mandatory: false,
  },
};

/** Every accepted name of a geo file attribute, lowercased, in priority order. */
export const geoAttributeAcceptedNames = (key: GeoAttributeKey): string[] =>
  uniq(
    [
      geoAttributeMappings[key].geoFile,
      geoAttributeMappings[key].shapefile,
      ...geoAttributeMappings[key].aliases,
      ...headerKeywordsMappings[key],
    ].map((name) => name.trim().toLowerCase())
  );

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
 * plus each enabled builtin or custom field that is required (`documentUrl1` stands
 * for "some document link"; a custom field is `attr:<key>`). Without the fields,
 * only the core ones.
 */
export const mandatoryColumns = (
  fields: readonly UploadField[] | null,
  variant: TemplateVariant
): string[] => {
  const columns: string[] = [...mandatoryCoreColumns(variant)];
  fields?.forEach((field) => {
    if (!field.enabled || !field.required) return;
    if (field.kind === "builtin")
      columns.push(field.id === "documents" ? "documentUrl1" : field.id);
    if (field.kind === "custom") columns.push(CUSTOM_PREFIX + field.id);
  });
  return columns;
};

interface ValidateDataParams {
  data: Record<string, string | number | null>[];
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
  mandatoryHeaders,
  t,
  language,
}: ValidateDataParams): string[][] =>
  data.map((row, idx) => {
    const errorMessages: string[] = [];
    const rowIdx = idx + 4; // The template has 3 rows of headers, so we need to add 3 to the index for proper row numbering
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
      }
    }
    return errorMessages;
  });

export const validateData = (params: ValidateDataParams): string[] =>
  validateRows(params).flat();

/**
 * Parses an Excel worksheet to extract headers and data.
 *
 * @param {XLSX.WorkSheet} worksheet - The Excel worksheet to parse
 * @returns {{
 *   data: Record<string, string>[],
 *   headers: string[]
 * }} An object containing:
 *   - data: Array of records representing the worksheet data (excluding headers)
 *   - headers: Array of header strings from row 2 of the worksheet
 *
 * @remarks
 * This function:
 * - Extracts headers from row 2 (index 1) of the worksheet
 * - Removes the first row and returns remaining data as an array of records
 * - Reads the 3 header rows over the sheet's whole width
 * - Returns data starting from row 4 (after skipping 3 header rows)
 * - Headers are taken from row 2 specifically, rows 1 and 3 are ignored
 */
const parseExcelData = (
  worksheet: XLSX.WorkSheet
): {
  data: Record<string, string>[];
  headers: string[];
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

  const headers = headersData[1] as string[];

  // Get all data
  const dataSheet = removeFirstNRow(worksheet, 1);
  return {
    data: sheetToJson(dataSheet).slice(1) as Record<string, string>[],
    headers,
  };
};

type MappedData = Record<string, unknown> & {
  documents: { name: string; url: string }[];
  attributes?: Record<string, string | number>;
};

const TEXT_MAX_LENGTH = 500;
const VALUE_MAX_LENGTH = 2048;
const MAX_ECHOED = 40;

// The API's number formats (apps/api/app/utils/numbers.py), spaces already removed.
// An invalid one is the API's 400, so keep them the same.
const NUMBER_FORMATS: Record<"es" | "en", RegExp> = {
  en: /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/,
  es: /^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/,
};

// `new URL` repairs `https:x`, `http:/x` and backslashes, while the API's `urlparse`
// (apps/api/app/utils/url.py) leaves the host empty, so require `//` and a host first.
const HTTP_AUTHORITY = /^https?:\/\/[^/?#]/i;

const isHttpLink = (text: string): boolean => {
  if (!HTTP_AUTHORITY.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && !!url.host;
  } catch {
    return false;
  }
};

type CustomValue =
  | { kind: "empty" }
  | { kind: "value"; value: string | number }
  | { kind: "invalid" }
  | { kind: "tooLong"; max: number };

/** A custom field's cell as `POST /farms/parse` reads it (apps/api/app/modules/farms/fields.py). */
const readCustomValue = (
  raw: unknown,
  type: CustomUploadField["type"],
  language: string
): CustomValue => {
  if (raw === null || raw === undefined) return { kind: "empty" };
  if (typeof raw === "string") {
    if (raw.length > VALUE_MAX_LENGTH)
      return { kind: "tooLong", max: VALUE_MAX_LENGTH };
    if (raw.trim() === "") return { kind: "empty" };
  }

  if (type === "number") {
    if (typeof raw === "number")
      return Number.isFinite(raw) ? { kind: "value", value: raw } : { kind: "invalid" };
    const text = typeof raw === "string" ? raw.trim() : "";
    return NUMBER_FORMATS[language === "es" ? "es" : "en"].test(
      text.replace(/ /g, "")
    )
      ? { kind: "value", value: text }
      : { kind: "invalid" };
  }

  if (type === "date") {
    const day = readProductionDay(raw);
    return day ? { kind: "value", value: day } : { kind: "invalid" };
  }

  const text =
    typeof raw === "string"
      ? raw.trim()
      : raw instanceof Date
        ? (readProductionDay(raw) ?? "")
        : String(raw);
  if (type === "text" && text.length > TEXT_MAX_LENGTH)
    return { kind: "tooLong", max: TEXT_MAX_LENGTH };
  if (type === "link" && !isHttpLink(text)) return { kind: "invalid" };
  return text ? { kind: "value", value: text } : { kind: "invalid" };
};

const echoed = (raw: unknown): string => {
  const text = raw instanceof Date ? (readProductionDay(raw) ?? "") : String(raw);
  return text.length > MAX_ECHOED ? `${text.slice(0, MAX_ECHOED)}…` : text;
};

/** The columns of a disabled builtin field: its values are dropped from every row. */
const disabledColumns = (fields: readonly UploadField[] | null): Set<string> =>
  new Set(
    (fields ?? []).flatMap((field) =>
      field.kind === "builtin" && !field.enabled ? FIELD_COLUMNS[field.id] : []
    )
  );

interface LoadExcelFileReturn {
  data: MappedData[];
  errorMessages: string[];
  /** What is wrong with each row of `data`, in the same order */
  rowProblems: RowProblems[];
  /** Rows with their coordinates filled in, even when the column is ignored */
  rowsWithCoordinates: number;
  /** What is wrong with the whole file: a required column it doesn't have */
  fileErrors: string[];
}

interface LoadExcelFileOptions {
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
  const { data, headers } = parseExcelData(worksheet);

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
  const coreColumns = mandatoryCoreColumns(variant) as ReadonlySet<string>;
  const mandatoryHeaders = required.filter(
    (column) => coreColumns.has(column) && !missingColumns.includes(column)
  );
  const fieldColumns = required.filter(
    (column) => !coreColumns.has(column) && !missingColumns.includes(column)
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

    const rowNumber = index + 4;
    const customValues: Record<string, string | number> = {};
    const problems: string[] = [];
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
      } else {
        problems.push(
          t("common:parseFileError:invalidFieldValue", {
            field: label,
            value: echoed(cell),
            row: rowNumber,
            ...AS_TEXT,
          })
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
    mandatoryHeaders,
    t,
    language,
  });
  // The required builtin fields, which the core check above doesn't know
  const builtinErrors = mappedData.map((row, index) =>
    fieldColumns.flatMap((column) => {
      if (column.startsWith(CUSTOM_PREFIX)) return [];
      const filled =
        column === "documentUrl1" ? row.documents.length > 0 : !!row[column];
      return filled ? [] : [missingDataMessage(columnHeader(column), index + 4)];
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
        ...builtinErrors[index],
        ...customProblems[index],
      ],
      missing: [],
    };
  });

  return {
    data: mappedData,
    errorMessages: [...fileErrors, ...problemMessages(rowProblems)],
    rowProblems,
    rowsWithCoordinates,
    fileErrors,
  };
};
