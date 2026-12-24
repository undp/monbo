import type { TFunction } from "i18next";
import { uniq } from "lodash";
import type {
  BuiltinUploadField,
  CustomUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import {
  CUSTOM_PREFIX,
  headerKeywordsMappings,
  normalizeHeader,
} from "@/utils/templateHeaders";
import { eudrFieldIds } from "@/utils/uploadFields";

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
  | "country"
  | "documentName1"
  | "documentUrl1"
  | "documentName2"
  | "documentUrl2"
  | "documentName3"
  | "documentUrl3";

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

const documentNames = (geoFile: string, shapefile: string): GeoAttributeNames => ({
  geoFile,
  shapefile,
  aliases: [],
  mandatory: false,
});

/**
 * The attributes a geo file's features are read from, like headerKeywordsMappings
 * for the Excel template's columns. Names are matched ignoring case and surrounding
 * spaces; when several are present, the first one with a value wins, in this order.
 * A GeoJSON exported by Monbo (download.ts::getRowCommonDataAsObject) uses these
 * names and writes each custom field in the report under its key, which
 * geoAttributeColumns accepts, so it can be uploaded again as is. It carries no
 * documents, no custom field kept out of the report and no region or association
 * kept out of it: the Excel export does.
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
  // Hectares. Monbo's GeoJSON export writes Area only when the area is known; old
  // exports wrote "0", which counts as missing.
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
  documentName1: documentNames("documentName1", "DOC1_NOM"),
  documentUrl1: documentNames("documentUrl1", "DOC1_URL"),
  documentName2: documentNames("documentName2", "DOC2_NOM"),
  documentUrl2: documentNames("documentUrl2", "DOC2_URL"),
  documentName3: documentNames("documentName3", "DOC3_NOM"),
  documentUrl3: documentNames("documentUrl3", "DOC3_URL"),
};

/** Every accepted name of a geo file attribute, lowercased, in priority order. */
export const geoAttributeAcceptedNames = (key: GeoAttributeKey): string[] =>
  uniq(
    [
      geoAttributeMappings[key].geoFile,
      geoAttributeMappings[key].shapefile,
      ...geoAttributeMappings[key].aliases,
      ...headerKeywordsMappings[key],
    ].map(normalizeHeader)
  );

const CORE_COLUMNS: GeoAttributeKey[] = ["producerName", "area"];

const PRODUCTION_COLUMNS = [
  ["productionDate", "productionDate"],
  ["productionDateEnd", "productionDateEnd"],
  ["productionQuantity", "production"],
  ["productionQuantityUnit", "production"],
  ["cropType", "cropType"],
] as const;

const DOCUMENT_COLUMNS: GeoAttributeKey[] = [
  "documentName1",
  "documentUrl1",
  "documentName2",
  "documentUrl2",
  "documentName3",
  "documentUrl3",
];

export interface GeoColumn {
  /** A GeoAttributeKey, or `attr:<key>` for a custom field */
  column: string;
  /** Accepted attribute names, normalized, in priority order */
  names: string[];
  required: boolean;
  /** Names shown in the help panel and in the missing-attribute message */
  geoFile: string;
  shapefile: string;
  /** The field of a builtin or custom column */
  field: BuiltinUploadField | CustomUploadField | null;
  /** Marked as needed for the EUDR; never changes what is read or required */
  eudr: boolean;
}

const builtinOf = (
  fields: readonly UploadField[] | null,
  id: BuiltinUploadField["id"]
): BuiltinUploadField | null =>
  (fields?.find((field) => field.kind === "builtin" && field.id === id) as
    | BuiltinUploadField
    | undefined) ?? null;

/**
 * The columns a geo file's features are read into for a country's fields: the core
 * data (as geoAttributeMappings), the builtin fields (region, association, documents
 * and the production ones) unless the country disabled them, and each enabled custom
 * field by its key or labels. A fixed name always wins: a
 * custom key or label equal to one is never read as the custom field. Without the
 * fields, the default configuration.
 */
export const geoAttributeColumns = (
  fields: readonly UploadField[] | null
): GeoColumn[] => {
  const eudrIds = eudrFieldIds(fields);
  const claimed = new Set<string>([
    ...geoAttributeAcceptedNames("id"),
    ...geoAttributeAcceptedNames("country"),
  ]);
  const claim = (names: string[]) => {
    const free = uniq(names).filter((name) => name && !claimed.has(name));
    free.forEach((name) => claimed.add(name));
    return free;
  };
  const fixed = (
    key: GeoAttributeKey,
    field: BuiltinUploadField | null,
    required: boolean,
    eudr: boolean,
    labels: string[] = []
  ): GeoColumn => ({
    column: key,
    names: claim([...geoAttributeAcceptedNames(key), ...labels.map(normalizeHeader)]),
    required,
    geoFile: geoAttributeMappings[key].geoFile,
    shapefile: geoAttributeMappings[key].shapefile,
    field,
    eudr,
  });

  const columns: GeoColumn[] = CORE_COLUMNS.map((key) =>
    fixed(
      key,
      null,
      geoAttributeMappings[key].mandatory,
      key === "producerName" && eudrIds.has("producer")
    )
  );
  const hidden: GeoColumn[] = [];
  PRODUCTION_COLUMNS.forEach(([key, id]) => {
    const field = builtinOf(fields, id);
    const required = field ? field.enabled && field.required : geoAttributeMappings[key].mandatory;
    const column = fixed(key, field, required, eudrIds.has(id));
    (field && !field.enabled ? hidden : columns).push(column);
  });
  (["region", "association"] as const).forEach((id) => {
    const field = builtinOf(fields, id);
    const column = fixed(
      id,
      field,
      field?.enabled === true && field.required,
      eudrIds.has(id),
      field ? [field.label.es, field.label.en] : []
    );
    (field && !field.enabled ? hidden : columns).push(column);
  });
  DOCUMENT_COLUMNS.forEach((key) => columns.push(fixed(key, null, false, false)));

  fields?.forEach((field) => {
    if (field.kind !== "custom" || !field.enabled) return;
    columns.push({
      column: CUSTOM_PREFIX + field.id,
      names: claim([field.id, field.label.es, field.label.en].map(normalizeHeader)),
      required: field.required,
      geoFile: field.id,
      shapefile: field.id.toUpperCase(),
      field,
      eudr: field.eudr,
    });
  });
  return columns;
};

/** A column's name for the user, in the page language (not lowercased). */
export const geoColumnName = (
  column: string,
  fields: readonly UploadField[] | null,
  t: TFunction,
  language: string
): string => {
  const lang = language === "en" ? "en" : "es";
  if (column.startsWith(CUSTOM_PREFIX)) {
    const field = fields?.find(
      (candidate) =>
        candidate.kind === "custom" && candidate.id === column.slice(CUSTOM_PREFIX.length)
    );
    return field ? field.label[lang] : column.slice(CUSTOM_PREFIX.length);
  }
  if (column === "region" || column === "association") {
    return builtinOf(fields, column)?.label[lang] ?? t(`common:geoFile:help:fields:${column}`);
  }
  if (column.startsWith("document")) return t("common:geoFile:help:fields:documents");
  return t(`common:geoFile:help:fields:${column}`);
};
