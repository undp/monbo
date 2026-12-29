import { TFunction } from "i18next";
import { FarmRow } from "@/interfaces/FarmRow";
import { Drawing, drawingToGeometryFields } from "@/utils/drawing";
import {
  COORDINATE_COLUMNS,
  mandatoryColumns,
  validateData,
} from "@/utils/excel";
import {
  DEFAULT_EUDR_FIELD_IDS,
  eudrFieldIds,
  pairedMissingColumns,
} from "@/utils/uploadFields";
import { CUSTOM_PREFIX } from "@/utils/templateHeaders";
import type {
  BuiltinUploadField,
  CoreUploadField,
  CustomUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import {
  isHttpUrl,
  parseTextNumber,
  readCustomValue,
  TEXT_MAX_LENGTH,
  VALUE_MAX_LENGTH,
} from "@/utils/fieldValues";
import { readProductionDay } from "@/utils/productionDate";

// The manual farm modal's form: its values, the row they make with the drawing,
// and their validation. Kept apart from the component so it can be tested without
// Google Maps.

export const MAX_DOCUMENTS = 3;

export interface ManualFarmValues {
  id: string;
  producerName: string;
  // yyyy-MM-dd, as a date input gives it
  productionDate: string;
  // yyyy-MM-dd, or "" when the production is a single date
  productionDateEnd: string;
  productionQuantity: string;
  productionQuantityUnit: string;
  cropType: string;
  region: string;
  association: string;
  // Hectares; only a point farm has it
  area: string;
  documents: { name: string; url: string }[];
  // The custom fields' text, by their key
  attributes: Record<string, string>;
}

export type TextField = Exclude<keyof ManualFarmValues, "documents" | "attributes">;
// A document's fields, by position: `documentUrl.0`
export type DocumentField = `documentName.${number}` | `documentUrl.${number}`;
export type AttributeField = `attr.${string}`;
export type FieldName = TextField | DocumentField | AttributeField | "documents";

export type FieldError =
  | "required"
  | "number"
  | "positive"
  | "url"
  | "date"
  | "tooLong"
  | "beforeStart";
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

export type CoreFormField = Exclude<TextField, "region" | "association">;

export type FormItem =
  | { kind: "core"; name: CoreFormField; required: boolean; eudr: boolean }
  | { kind: "builtin"; field: BuiltinUploadField; required: boolean; eudr: boolean }
  | { kind: "documents"; required: boolean; eudr: boolean }
  | { kind: "custom"; field: CustomUploadField; required: boolean; eudr: boolean };

const core = (id: CoreUploadField["id"], required = false): UploadField => ({
  kind: "core",
  id,
  enabled: true,
  required,
  inReport: true,
  eudr: DEFAULT_EUDR_FIELD_IDS.has(id),
  label: { es: "", en: "" },
});
const builtin = (
  id: BuiltinUploadField["id"],
  required = false
): UploadField => ({
  kind: "builtin",
  id,
  enabled: true,
  required,
  inReport: true,
  eudr: DEFAULT_EUDR_FIELD_IDS.has(id),
  label: { es: "", en: "" },
});

// The fields the API answers for a country without its own, in their order
const DEFAULT_FORM_FIELDS: readonly UploadField[] = [
  core("id"),
  core("producer", true),
  builtin("productionDate", true),
  builtin("productionDateEnd"),
  builtin("production", true),
  builtin("region"),
  core("coordinates", true),
  core("area"),
  builtin("cropType", true),
  builtin("association"),
  core("documents"),
];

const formFields = (fields: readonly UploadField[] | null) =>
  fields ?? DEFAULT_FORM_FIELDS;

const findBuiltin = (
  fields: readonly UploadField[] | null,
  id: BuiltinUploadField["id"]
) =>
  formFields(fields).find(
    (field): field is BuiltinUploadField =>
      field.kind === "builtin" && field.id === id
  );

const customFields = (fields: readonly UploadField[] | null) =>
  formFields(fields).filter(
    (field): field is CustomUploadField =>
      field.kind === "custom" && field.enabled
  );

const coreItem = (name: CoreFormField, eudr = false): FormItem => ({
  kind: "core",
  name,
  required: name === "area" || name === "producerName",
  eudr,
});

/**
 * The form's items in the country's order, split into the two sections by the
 * fields' required flags. A disabled field has no item; the end date stays under the
 * start date, a point's area closes the mandatory section and the documents, never
 * required, close the optional one.
 */
export const formLayout = (
  fields: readonly UploadField[] | null,
  point: boolean
): { mandatory: FormItem[]; optional: FormItem[] } => {
  const mandatory: FormItem[] = [];
  const optional: FormItem[] = [];
  let documents: FormItem | null = null;
  const eudrIds = eudrFieldIds(fields);
  const place = (item: FormItem) =>
    (item.required ? mandatory : optional).push(item);

  formFields(fields).forEach((field) => {
    if (field.kind === "core") {
      if (field.id === "id") place(coreItem("id"));
      else if (field.id === "producer") place(coreItem("producerName", eudrIds.has("producer")));
      else if (field.id === "documents")
        documents = { kind: "documents", required: false, eudr: false };
      return;
    }
    if (!field.enabled) return;
    const { required } = field;
    if (field.kind === "custom") {
      place({ kind: "custom", field, required, eudr: eudrIds.has(field.id) });
    } else if (field.id === "productionDate") {
      const end = findBuiltin(fields, "productionDateEnd");
      const items: FormItem[] = [
        {
          kind: "core",
          name: "productionDate",
          required,
          eudr: eudrIds.has("productionDate"),
        },
      ];
      if (end?.enabled)
        items.push({
          kind: "core",
          name: "productionDateEnd",
          required: end.required,
          eudr: eudrIds.has("productionDateEnd"),
        });
      (required ? mandatory : optional).push(...items);
    } else if (field.id === "production") {
      const quantity = {
        kind: "core",
        name: "productionQuantity",
        required: field.required,
        eudr: eudrIds.has("production"),
      } as const;
      place(quantity);
      place({ ...quantity, name: "productionQuantityUnit" });
    } else if (field.id === "cropType") {
      place({ kind: "core", name: "cropType", required, eudr: eudrIds.has("cropType") });
    } else if (field.id !== "productionDateEnd") {
      place({ kind: "builtin", field, required, eudr: eudrIds.has(field.id) });
    }
  });
  if (documents) place(documents);
  if (point) mandatory.push(coreItem("area"));
  return { mandatory, optional };
};

const itemName = (item: FormItem): FieldName =>
  item.kind === "core"
    ? item.name
    : item.kind === "documents"
      ? "documents"
      : item.kind === "builtin"
        ? (item.field.id as "region" | "association")
        : `attr.${item.field.id}`;

/** The mandatory items still empty, in the form's order. */
export const missingFields = (
  values: ManualFarmValues,
  point: boolean,
  fields: readonly UploadField[] | null = null
): FieldName[] =>
  formLayout(fields, point)
    .mandatory.filter((item) => {
      if (!item.required) return false;
      if (item.kind === "core") return !values[item.name].trim();
      if (item.kind === "builtin") return !values[item.field.id as "region" | "association"].trim();
      if (item.kind === "documents")
        return !values.documents.some(({ url }) => url.trim());
      return !(values.attributes[item.field.id] ?? "").trim();
    })
    .map(itemName);

/** A field's label: the country's for configurable ones, else the form's own. */
export const fieldLabel = (
  name: FieldName,
  fields: readonly UploadField[] | null,
  t: TFunction<"translation", undefined>,
  language: string
): string => {
  const lang = language === "es" ? "es" : "en";
  if (name.startsWith("attr.")) {
    const key = name.slice("attr.".length);
    const field = customFields(fields).find(({ id }) => id === key);
    return field ? field.label[lang] : key;
  }
  if (name === "region" || name === "association") {
    const field = fields ? findBuiltin(fields, name) : undefined;
    if (field?.label[lang]) return field.label[lang];
  }
  return t(`manualFarm:fields:${name}`);
};

/** The longest text a custom field accepts, for its "too long" message. */
export const customMaxLength = (type: CustomUploadField["type"]) =>
  type === "text" ? TEXT_MAX_LENGTH : VALUE_MAX_LENGTH;

export const QUANTITY_UNITS = ["kg", "t", "qq"] as const;

/** The unit select's choice for a stored unit: a listed code, or "other" for any other text. */
export const unitChoiceOf = (unit: string) =>
  unit === ""
    ? ""
    : (QUANTITY_UNITS as readonly string[]).includes(unit)
      ? unit
      : "other";

export const emptyValues = (): ManualFarmValues => ({
  id: "",
  producerName: "",
  productionDate: "",
  productionDateEnd: "",
  productionQuantity: "",
  productionQuantityUnit: "",
  cropType: "",
  region: "",
  association: "",
  area: "",
  documents: [],
  attributes: {},
});

const formatLocaleNumber = (value: number, language: string) =>
  language === "es" ? String(value).replace(".", ",") : String(value);

const text = (value: unknown) =>
  value === null || value === undefined ? "" : String(value);

/** A listed row's data as the form's values, for edit mode. */
export const rowToValues = (
  row: FarmRow,
  language: string
): ManualFarmValues => {
  const number = (value: unknown) =>
    typeof value === "number"
      ? formatLocaleNumber(value, language)
      : text(value);
  return {
    id: text(row.id),
    producerName: text(row.producerName),
    productionDate: readProductionDay(row.productionDate) ?? "",
    productionDateEnd: readProductionDay(row.productionDateEnd) ?? "",
    productionQuantity: number(row.productionQuantity),
    productionQuantityUnit: text(row.productionQuantityUnit),
    cropType: text(row.cropType),
    region: text(row.region),
    association: text(row.association),
    area: row.geometryType === "Point" ? number(row.area) : "",
    documents: row.documents
      .slice(0, MAX_DOCUMENTS)
      .map(({ name, url }) => ({ name, url })),
    attributes: Object.fromEntries(
      Object.entries(row.attributes ?? {})
        .filter(([, value]) => value !== null)
        .map(([key, value]) => [key, number(value)])
    ),
  };
};

interface ValidateParams {
  values: ManualFarmValues;
  drawing: Drawing | null;
  t: TFunction<"translation", undefined>;
  language: string;
  // The country's upload fields; null shows and sends the defaults
  fields?: readonly UploadField[] | null;
}

export interface ValidationResult {
  // Set when the farm can be added
  row: FarmRow | null;
  fieldErrors: FieldErrors;
  // The template's validation messages that name no field (the geometry's)
  rowErrors: string[];
  // There is no finished polygon or point
  missingGeometry: boolean;
}

/** Why a typed number can't be used as a positive quantity, or null when it can. */
export const positiveNumberError = (
  text: string,
  language: string
): "required" | "number" | "positive" | null => {
  if (!text.trim()) return "required";
  const value = parseTextNumber(text.trim(), language);
  if (value === null) return "number";
  if (!Number.isFinite(value) || value <= 0) return "positive";
  return null;
};

/**
 * Validates the form and the drawing, and builds the farm's row. The mandatory
 * fields are the template's, checked as `validateData` checks a row; numbers are
 * parsed as the API parses them and sent as numbers. Then the whole row goes
 * through `validateData`, as an Excel row does.
 */
export const validateManualFarm = ({
  values,
  drawing,
  t,
  language,
  fields = null,
}: ValidateParams): ValidationResult => {
  const fieldErrors: FieldErrors = {};
  const trimmed = (field: TextField) => values[field].trim();
  const optional = (field: TextField) => trimmed(field) || null;
  const region = findBuiltin(fields, "region");
  const association = findBuiltin(fields, "association");
  const point = drawing?.type === "point";
  const items = Object.values(formLayout(fields, point)).flat();
  const shown = (name: TextField) =>
    items.some((item) => item.kind === "core" && item.name === name);
  const typed = (name: TextField) => (shown(name) ? trimmed(name) : "");
  items.forEach((item) => {
    if (item.kind === "core" && item.required && item.name !== "area" && !trimmed(item.name))
      fieldErrors[item.name] = "required";
  });
  pairedMissingColumns({
    productionQuantity: typed("productionQuantity"),
    productionQuantityUnit: typed("productionQuantityUnit"),
    productionDate: typed("productionDate"),
    productionDateEnd: typed("productionDateEnd"),
  }).forEach((column) => {
    fieldErrors[column as TextField] = "required";
  });

  if (region?.enabled && region.required && !trimmed("region"))
    fieldErrors.region = "required";
  if (association?.enabled && association.required && !trimmed("association"))
    fieldErrors.association = "required";

  const start = typed("productionDate");
  const end = typed("productionDateEnd");
  if (end && start && end < start) fieldErrors.productionDateEnd = "beforeStart";

  const positiveNumber = (field: TextField) => {
    const error = positiveNumberError(values[field], language);
    if (error) fieldErrors[field] = error;
    return error === "required" ? null : parseTextNumber(trimmed(field), language);
  };
  const productionQuantity = typed("productionQuantity")
    ? positiveNumber("productionQuantity")
    : null;
  const area = point ? positiveNumber("area") : null;

  const documents = values.documents
    .slice(0, MAX_DOCUMENTS)
    .map(({ name, url }) => ({ name: name.trim(), url: url.trim() }));
  documents.forEach(({ name, url }, index) => {
    if (!url && name) fieldErrors[`documentUrl.${index}`] = "required";
    else if (url && !isHttpUrl(url))
      fieldErrors[`documentUrl.${index}`] = "url";
  });

  const INVALID_BY_TYPE = {
    text: "required",
    number: "number",
    link: "url",
    date: "date",
  } as const satisfies Record<CustomUploadField["type"], FieldError>;
  const attributes: Record<string, string | number> = {};
  customFields(fields).forEach((field) => {
    const typed = values.attributes[field.id] ?? "";
    const result = readCustomValue(typed, field.type, language);
    const name: AttributeField = `attr.${field.id}`;
    if (result.kind === "empty") {
      if (field.required) fieldErrors[name] = "required";
    } else if (result.kind === "invalid") {
      fieldErrors[name] = INVALID_BY_TYPE[field.type];
    } else if (result.kind === "tooLong") {
      fieldErrors[name] = "tooLong";
    } else if (result.kind === "ambiguous") {
      // Typed in the page's own locale, so "1.200" has one reading here.
      attributes[field.id] =
        parseTextNumber(typed, language) ?? typed.trim();
    } else {
      attributes[field.id] =
        field.type === "number"
          ? (parseTextNumber(typed, language) ?? result.value)
          : result.value;
    }
  });

  const geometry = drawing ? drawingToGeometryFields(drawing) : null;
  const missingGeometry = !geometry;
  if (Object.keys(fieldErrors).length > 0 || !geometry) {
    return { row: null, fieldErrors, rowErrors: [], missingGeometry };
  }

  const row: FarmRow = {
    id: optional("id"),
    producerName: trimmed("producerName"),
    productionDate: start || null,
    productionDateEnd: end || null,
    productionQuantity,
    productionQuantityUnit:
      productionQuantity === null ? null : typed("productionQuantityUnit"),
    region: region?.enabled ? optional("region") : null,
    association: association?.enabled ? optional("association") : null,
    cropType: typed("cropType") || null,
    ...geometry,
    area,
    documents: documents.filter(({ url }) => url),
    ...(Object.keys(attributes).length > 0 && { attributes }),
  };

  const rowErrors = validateData({
    data: [row as unknown as Record<string, string | number | null>],
    mandatoryHeaders: mandatoryColumns(fields, "coordinates").filter(
      (column) =>
        !column.startsWith(CUSTOM_PREFIX) &&
        !COORDINATE_COLUMNS.includes(column) &&
        column !== "region" &&
        column !== "association"
    ),
    t,
    language,
  });
  return {
    row: rowErrors.length ? null : row,
    fieldErrors,
    rowErrors,
    missingGeometry,
  };
};
