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
