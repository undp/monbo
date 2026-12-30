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
