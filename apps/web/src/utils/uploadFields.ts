import type {
  BuiltinUploadField,
  CoreUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import type { TemplateColumn } from "@/utils/excel";

/** The template columns each core or builtin field fills, in template order. */
export const FIELD_COLUMNS: Record<
  CoreUploadField["id"] | BuiltinUploadField["id"],
  readonly TemplateColumn[]
> = {
  id: ["id"],
  producer: ["producerName"],
  productionDate: ["productionDate"],
  productionDateEnd: ["productionDateEnd"],
  production: ["productionQuantity", "productionQuantityUnit"],
  coordinates: ["coordinatesFormat", "geometryType", "farmCoordinates"],
  area: ["area"],
  cropType: ["cropType"],
  region: ["region"],
  association: ["association"],
  documents: [
    "documentName1",
    "documentUrl1",
    "documentName2",
    "documentUrl2",
    "documentName3",
    "documentUrl3",
  ],
};

/** The default configuration's EUDR fields, for while a country's fields are null. */
export const DEFAULT_EUDR_FIELD_IDS: ReadonlySet<string> = new Set([
  "producer",
  "coordinates",
  "productionDate",
  "production",
  "cropType",
]);

/** The ids of the fields marked as needed for the EUDR. `eudr` is effective: false when disabled. */
export const eudrFieldIds = (
  fields: readonly UploadField[] | null
): ReadonlySet<string> =>
  fields
    ? new Set(fields.filter((field) => field.eudr).map((field) => field.id))
    : DEFAULT_EUDR_FIELD_IDS;

/** The template columns of `fields`, in order. Custom fields have none yet. */
export const templateColumnsOf = (
  fields: readonly UploadField[]
): TemplateColumn[] =>
  fields.flatMap((field) =>
    field.kind === "custom" ? [] : [...FIELD_COLUMNS[field.id]]
  );

const filled = (value: unknown): boolean =>
  value !== null &&
  value !== undefined &&
  !(typeof value === "string" && value.trim() === "");

/**
 * The columns a row must also fill whatever the country requires: a quantity needs
 * its unit and an end date needs a start date. A unit alone is not an error.
 */
export const pairedMissingColumns = (
  row: Record<string, unknown>
): TemplateColumn[] => {
  const missing: TemplateColumn[] = [];
  if (filled(row.productionQuantity) && !filled(row.productionQuantityUnit)) missing.push("productionQuantityUnit");
  if (filled(row.productionDateEnd) && !filled(row.productionDate)) missing.push("productionDate");
  return missing;
};
