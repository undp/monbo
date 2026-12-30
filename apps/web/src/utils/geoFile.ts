import { TFunction } from "i18next";
import { apiParamsOptions } from "@/utils/apiParams";
import { AS_TEXT } from "@/utils/asText";
import { uniq } from "lodash";
import { Accept } from "react-dropzone";
import { FarmRow } from "@/interfaces/FarmRow";
import { ImportedFeature, ImportedFile, ImportIssue } from "@/interfaces/Farm";
import { getCountryName } from "@/utils/countries";
import { readProductionDay } from "@/utils/productionDate";
import { RowProblems, problemMessages } from "@/utils/rowProblems";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import {
  CORE_NUMBER_COLUMNS,
  echoFieldValue,
  isAmbiguousNumber,
  isInvalidCoreNumber,
  isOutOfRangeCoreNumber,
  readCustomValue,
} from "@/utils/fieldValues";
import {
  GeoAttributeKey,
  geoAttributeAcceptedNames,
  geoAttributeColumns,
  geoAttributeMappings,
} from "@/utils/geoAttributes";
import { CUSTOM_PREFIX, normalizeHeader } from "@/utils/templateHeaders";
import { pairedMissingColumns } from "@/utils/uploadFields";
import type { TemplateColumn } from "@/utils/excel";

// A geo file (GeoJSON, KML, KMZ or zipped Shapefile) is read by /farms/import: each
// feature is a farm. Its data comes from its attributes (geoFeaturesToFarmRows), or
// from an Excel joined by ID (geoFileJoin.ts).

export const GEO_FILE_EXTENSIONS = [".geojson", ".json", ".kml", ".kmz", ".zip"];

export const EXCEL_ACCEPT: Accept = {
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
};

/** What the upload's drop zone takes: the Excel template or a geo file. */
export const UPLOAD_FILE_ACCEPT: Accept = {
  ...EXCEL_ACCEPT,
  "application/geo+json": [".geojson"],
  "application/json": [".json"],
  "application/vnd.google-earth.kml+xml": [".kml"],
  "application/vnd.google-earth.kmz": [".kmz"],
  "application/zip": [".zip"],
};

const extensionOf = (file: File) => {
  const dot = file.name.lastIndexOf(".");
  return dot === -1 ? "" : file.name.slice(dot).toLowerCase();
};

export const isGeoFile = (file: File) =>
  GEO_FILE_EXTENSIONS.includes(extensionOf(file));

/** In a KML or KMZ, a placemark's name is its farm's ID when it has no ID attribute
 * (as in a Google Earth file). */
export const usesNameAsId = (geoFile: ImportedFile) =>
  geoFile.format === "kml" || geoFile.format === "kmz";

type Properties = ImportedFeature["properties"];
type PropertyValue = Properties[string];

/** An ID as farms are compared: trimmed text, so the number 1 matches "1". */
export const normalizeFarmId = (value: unknown): string | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const id = String(value).trim();
  return id === "" ? null : id;
};

/** A feature's farm ID: its `id` attribute in any case (`id`, `ID`, `Id`...), else,
 * in a KML or KMZ, its placemark's name. */
export const geoFeatureId = (
  properties: Properties,
  nameIsId: boolean
): string | null => {
  const idKeys = Object.keys(properties)
    .filter((key) => key.toLowerCase() === "id")
    // The exact `id` first, should a file have more than one spelling.
    .sort((a, b) => Number(b === "id") - Number(a === "id"));
  for (const key of [...idKeys, ...(nameIsId ? ["Name"] : [])]) {
    const id = normalizeFarmId(properties[key]);
    if (id) return id;
  }
  return null;
};

// The messages are shown as text, not HTML: names and ids from the file must not be
// escaped (a "/" would show as "&#x2F;"). Re-exported for the geo file modules.
export { AS_TEXT };

/** How a feature is named in messages: its position, and its ID when it has one. */
export const featureLabel = (
  t: TFunction,
  feature: ImportedFeature,
  id: string | null
): string =>
  id !== null
    ? t("common:geoFile:featureLabelWithId", {
        position: feature.position,
        id,
        ...AS_TEXT,
      })
    : t("common:geoFile:featureLabel", { position: feature.position });

/** An issue from /farms/import in the user's language; the API's English text is
 * the fallback for codes this UI doesn't know yet. */
export const geoIssueText = (
  t: TFunction,
  issue: ImportIssue,
  feature?: string
): string =>
  t(`common:geoFile:issues:${issue.code}`, {
    ...apiParamsOptions({ ...issue.params, feature }),
    ...AS_TEXT,
    defaultValue: feature ? `${feature}: ${issue.message}` : issue.message,
  });

/** The problems /farms/import found in one feature, naming it. */
const featureIssuesOf = (
  t: TFunction,
  geoFile: ImportedFile,
  feature: ImportedFeature
): string[] => {
  const label = featureLabel(
    t,
    feature,
    geoFeatureId(feature.properties, usesNameAsId(geoFile))
  );
  return feature.errors.map((issue) => geoIssueText(t, issue, label));
};

/** The problems /farms/import found in the features, each naming its feature. */
export const featureIssues = (t: TFunction, geoFile: ImportedFile): string[] =>
  geoFile.features.flatMap((feature) => featureIssuesOf(t, geoFile, feature));

/** The farms' countries in an EUDR GeoJSON's `ProducerCountry`, other than the
 * analysis country: the report would state the wrong country, as with the old
 * template's country column. */
export const otherCountryError = (
  countries: string[],
  t: TFunction,
  language: string,
  selectedCountry: string | null
): string | null => {
  const others = uniq(
    countries.map((code) => code.toUpperCase()).filter((code) => code !== selectedCountry)
  );
  if (others.length === 0) return null;
  const name = (code: string) =>
    getCountryName(code, language === "en" ? "en" : "es") ?? code;
  return t("common:parseFileError:otherCountry", {
    countries: others.map(name).join(", "),
    country: selectedCountry ? name(selectedCountry) : "",
  });
};

/** A value as the farm row takes it: trimmed, with empty strings as missing. */
const cleanValue = (value: PropertyValue): string | number | boolean | null => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

// Geo files hold machine-written numbers ("1200.5"), not the user's locale format:
// /farms/parse would read "1200.5" as 12005 in Spanish, so plain decimals are sent
// as numbers. An ambiguous one ("1.200") stays text and is an error of its feature.
// Anything else stays text for the format check and /farms/parse in the user's locale.
const MACHINE_NUMBER = /^-?\d+(\.\d+)?$/;
const toNumberIfMachineFormatted = (value: unknown) =>
  typeof value === "string" &&
  MACHINE_NUMBER.test(value) &&
  !isAmbiguousNumber(value)
    ? Number(value)
    : value;

type CleanProperties = Map<string, ReturnType<typeof cleanValue>>;

/** The feature's attributes by normalized name (lowercased, trimmed, inner spaces
 * collapsed). */
const cleanProperties = (properties: Properties): CleanProperties => {
  const cleaned: CleanProperties = new Map();
  for (const [name, value] of Object.entries(properties)) {
    const key = normalizeHeader(name);
    if (cleaned.get(key) != null) continue;
    cleaned.set(key, cleanValue(value));
  }
  return cleaned;
};

/** The value of the first accepted name the feature has a value for. */
const readAttribute = (properties: CleanProperties, names: string[]) => {
  for (const name of names) {
    const value = properties.get(name);
    if (value !== null && value !== undefined) return value;
  }
  return null;
};

/** The country a feature declares, under any of the accepted names (the EUDR
 * GeoJSON's `ProducerCountry`, a Shapefile's `PAIS`, the template's headers).
 * Only checked against the selected country, never used as the farm's country. */
export const geoFeatureCountry = (properties: Properties): string | null => {
  const country = readAttribute(
    cleanProperties(properties),
    geoAttributeAcceptedNames("country")
  );
  return typeof country === "string" ? country : null;
};

// The ID is read by geoFeatureId (with the KML name), the country only checked. Kept
// for compatibility: the reader follows geoAttributeColumns.
export const DATA_KEYS = (Object.keys(geoAttributeMappings) as GeoAttributeKey[]).filter(
  (key) => key !== "id" && key !== "country"
);

const DOCUMENT_SLOTS = [1, 2, 3] as const;

/** The documents a feature carries in `documentNameN` / `documentUrlN`, which are
 * removed from the row (the farm takes them as a `documents` list). */
const takeDocuments = (row: Record<string, unknown>) => {
  const documents = DOCUMENT_SLOTS.flatMap((slot) => {
    const url = row[`documentUrl${slot}`];
    return url ? [{ name: String(row[`documentName${slot}`] ?? ""), url: String(url) }] : [];
  });
  DOCUMENT_SLOTS.forEach((slot) => {
    delete row[`documentName${slot}`];
    delete row[`documentUrl${slot}`];
  });
  return documents;
};

/** Which mandatory attributes the features miss, and how many features miss any. */
export interface MissingAttributes {
  /** Column ids: a GeoAttributeKey, or `attr:<key>` for a custom field */
  attributes: string[];
  features: number;
}

interface FarmRowsResult {
  rows: FarmRow[];
  errorMessages: string[];
  /** What is wrong with each feature, in the order of `rows` */
  rowProblems: RowProblems[];
}

/**
 * Turns a geo file's features into the rows /farms/parse takes, as
 * loadExcelFileFarmsData does with the template's rows: each farm's data comes from
 * its feature's attributes (geoAttributeColumns for the country's `fields`), its
 * geometry from the file.
 */
export const geoFeaturesToFarmRows = (
  geoFile: ImportedFile,
  t: TFunction,
  language: string,
  // The analysis country: every farm gets it, so a file can't list another one.
  selectedCountry: string | null,
  fields: readonly UploadField[] | null = null
): FarmRowsResult => {
  const nameIsId = usesNameAsId(geoFile);
  const columns = geoAttributeColumns(fields);
  const fieldLanguage = language === "en" ? "en" : "es";
  const rowProblems: RowProblems[] = [];

  const rows = geoFile.features.map((feature) => {
    const properties = cleanProperties(feature.properties);
    const id = geoFeatureId(feature.properties, nameIsId);
    const row: Record<string, unknown> = { id, documents: [] };
    const customValues: Record<string, string | number> = {};
    const label = featureLabel(t, feature, id);
    const customProblems: string[] = [];
    const emptyCustom = new Set<string>();
    columns.forEach((column) => {
      const raw = readAttribute(properties, column.names);
      if (!column.column.startsWith(CUSTOM_PREFIX)) {
        row[column.column] = raw;
        return;
      }
      const field = column.field as CustomUploadField;
      const read = readCustomValue(
        field.type === "number" ? toNumberIfMachineFormatted(raw) : raw,
        field.type,
        language
      );
      if (read.kind === "value") customValues[field.id] = read.value;
      else if (read.kind === "empty") emptyCustom.add(field.id);
      else if (read.kind === "tooLong")
        customProblems.push(
          t("common:geoFile:fieldTooLong", {
            field: field.label[fieldLanguage],
            max: read.max,
            feature: label,
            ...AS_TEXT,
          })
        );
      else if (read.kind === "ambiguous")
        customProblems.push(
          t("common:geoFile:ambiguousNumber", {
            field: field.label[fieldLanguage],
            value: echoFieldValue(raw),
            feature: label,
            ...AS_TEXT,
          })
        );
      else if (read.kind === "invalid")
        customProblems.push(
          t(
            field.type === "number"
              ? "common:geoFile:invalidNumber"
              : "common:geoFile:invalidFieldValue",
            {
              field: field.label[fieldLanguage],
              value: echoFieldValue(raw),
              feature: label,
              ...AS_TEXT,
            }
          )
        );
    });
    (["productionDate", "productionDateEnd"] as const).forEach((key) => {
      const value = row[key];
      if (value !== null && value !== undefined) {
        row[key] = readProductionDay(value) ?? String(value);
      }
    });
    row.productionQuantity = toNumberIfMachineFormatted(row.productionQuantity);
    row.area = toNumberIfMachineFormatted(row.area);
    // Exports made before the area was written carry "Area": "0" for every farm
    if (row.area === 0 || row.area === "0") row.area = null;
    row.documents = takeDocuments(row);
    if (Object.keys(customValues).length > 0) row.attributes = customValues;

    const country = geoFeatureCountry(feature.properties);

    const paired = pairedMissingColumns(row);
    const missingColumns = columns.filter((column) =>
      column.required
        ? column.column.startsWith(CUSTOM_PREFIX)
          ? emptyCustom.has((column.field as CustomUploadField).id)
          : row[column.column] === null
        : paired.includes(column.column as TemplateColumn)
    );
    const missingHere = missingColumns.map(({ column }) => column);
    const start = readProductionDay(row.productionDate);
    const end = readProductionDay(row.productionDateEnd);
    const invalidNumberErrors = CORE_NUMBER_COLUMNS.flatMap((key) => {
      const message = isAmbiguousNumber(row[key])
        ? "common:geoFile:ambiguousNumber"
        : isInvalidCoreNumber(row[key], language)
          ? "common:geoFile:invalidNumber"
          : isOutOfRangeCoreNumber(row[key], language)
            ? "common:geoFile:outOfRangeNumber"
            : null;
      if (!message) return [];
      const column = columns.find((candidate) => candidate.column === key);
      return [
        t(message, {
          field: column ? `${column.geoFile} / ${column.shapefile}` : key,
          value: echoFieldValue(row[key]),
          feature: label,
          ...AS_TEXT,
        }),
      ];
    });
    const dateErrors = [
      ...(row.productionDate && !start
        ? [
            t("common:geoFile:invalidProductionDate", {
              feature: label,
              value: String(row.productionDate),
              ...AS_TEXT,
            }),
          ]
        : []),
      ...(row.productionDateEnd && !end
        ? [
            t("common:geoFile:invalidProductionDateEnd", {
              feature: label,
              value: String(row.productionDateEnd),
              ...AS_TEXT,
            }),
          ]
        : []),
      ...(start && end && end < start
        ? [t("common:geoFile:productionDateRange", { feature: label, ...AS_TEXT })]
        : []),
    ];
    rowProblems.push({
      otherCountry: country
        ? otherCountryError([country], t, language, selectedCountry)
        : null,
      errors: [
        ...featureIssuesOf(t, geoFile, feature),
        ...missingColumns.map((column) =>
          t("common:geoFile:mandatoryAttributeMissing", {
            attribute: `${column.geoFile} / ${column.shapefile}`,
            feature: label,
            ...AS_TEXT,
          })
        ),
        ...dateErrors,
        ...invalidNumberErrors,
        ...customProblems,
      ],
      missing: missingHere,
    });

    return {
      ...row,
      coordinatesFormat: "WKT",
      geometryType: feature.geometryType,
      farmCoordinates: feature.farmCoordinates,
    } as FarmRow;
  });

  return { rows, errorMessages: problemMessages(rowProblems), rowProblems };
};
