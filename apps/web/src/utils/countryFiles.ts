import type { TFunction } from "i18next";
import { exampleFileName } from "@/config/uploadExamples";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import {
  EXAMPLE_ASSOCIATION,
  EXAMPLE_PRODUCTION_UNIT,
  geojsonFarms,
  option1Farms,
  OPTION_3_FARMS,
  type ExampleFarm,
} from "./uploadExampleFarms";
import { TEXT_MAX_LENGTH } from "./fieldValues";
import { geoAttributeColumns } from "./geoAttributes";
import {
  buildUploadTemplate,
  templateColumns,
  uploadTemplateFileName,
  type TemplateCell,
  type TemplateColumnSpec,
  type TemplateLanguage,
  type TemplateVariant,
} from "./uploadTemplate";

/** The files generated for the selected country; the `Geo` ones are method 3's. */
export type CountryFile =
  | "template"
  | "templateGeo"
  | "example"
  | "exampleGeo"
  | "exampleGeojson";

type ExcelFile = Exclude<CountryFile, "exampleGeojson">;

const VARIANT: Record<ExcelFile, TemplateVariant> = {
  template: "coordinates",
  templateGeo: "geo",
  example: "coordinates",
  exampleGeo: "geo",
};

const exampleFarms = (
  file: "example" | "exampleGeo",
  country: string
): readonly ExampleFarm[] =>
  file === "example" ? option1Farms(country) : OPTION_3_FARMS;

const CUSTOM_NUMBER = 100;

const dayAsText = (day: string): string => {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
};

const dayAsIso = (day: string): string => day;

const documentUrl = (farm: ExampleFarm) =>
  `https://www.example.org/${farm.id}.pdf`;

/** Whether a builtin field is required, so every farm needs a value for it. */
const mustFillEveryFarm = (
  fields: readonly UploadField[],
  id: "association" | "documents"
): boolean => {
  const field = fields.find(
    (candidate) => candidate.kind === "builtin" && candidate.id === id
  );
  if (!field) return false;
  const fillEveryFarm = field.enabled && field.required;
  return fillEveryFarm;
};

const customValue = (
  field: CustomUploadField,
  farm: ExampleFarm,
  t: TFunction,
  language: TemplateLanguage,
  formatDay: (day: string) => string = dayAsText
): TemplateCell => {
  switch (field.type) {
    case "number":
      return CUSTOM_NUMBER;
    case "date":
      return formatDay(farm.productionDate);
    case "link":
      return `https://www.example.org/${farm.id}`;
    case "text": {
      const example = field.example?.[language].trim() ?? "";
      return example.length >= 1 && example.length <= TEXT_MAX_LENGTH
        ? example
        : t("common:uploadExamples:customText", { lng: language });
    }
  }
};

/**
 * The example farms as rows of cells, aligned with `columns`: the farms' data where
 * the example has it, and a value for every required field and every custom field.
 */
export const exampleRows = (
  columns: readonly TemplateColumnSpec[],
  farms: readonly ExampleFarm[],
  t: TFunction,
  language: TemplateLanguage,
  fields: readonly UploadField[]
): TemplateCell[][] => {
  const associationEveryFarm = mustFillEveryFarm(fields, "association");
  const documentEveryFarm = mustFillEveryFarm(fields, "documents");
  const customFields = new Map(
    fields.flatMap((field) =>
      field.kind === "custom" ? [[field.id, field] as const] : []
    )
  );

  const cell = (key: string, farm: ExampleFarm): TemplateCell => {
    const custom = customFields.get(key);
    if (custom) return customValue(custom, farm, t, language);

    const withDocument = farm.document || documentEveryFarm;
    switch (key) {
      case "id":
        return farm.id;
      case "producerName":
        return farm.producerName;
      case "productionDate":
        return dayAsText(farm.productionDate);
      case "productionQuantity":
        return farm.productionQuantity;
      case "productionQuantityUnit":
        return EXAMPLE_PRODUCTION_UNIT;
      case "region":
        return farm.region;
      case "cropType":
        return t("common:uploadExamples:crop", { lng: language });
      case "association":
        return farm.association ?? (associationEveryFarm ? EXAMPLE_ASSOCIATION : null);
      case "area":
        return farm.area;
      case "geometryType":
        return farm.geometryType;
      case "coordinatesFormat":
        return farm.coordinatesFormat ?? null;
      case "farmCoordinates":
        return farm.farmCoordinates ?? null;
      case "documentName1":
        return withDocument
          ? t("common:uploadExamples:documentName", { lng: language })
          : null;
      case "documentUrl1":
        return withDocument ? documentUrl(farm) : null;
      default:
        return null;
    }
  };

  return farms.map((farm) => columns.map((column) => cell(column.key, farm)));
};

const customFieldsOf = (fields: readonly UploadField[]): CustomUploadField[] =>
  fields.filter(
    (field): field is CustomUploadField => field.kind === "custom" && field.enabled
  );

const builtinEnabled = (
  fields: readonly UploadField[],
  id: "region" | "association" | "documents"
): boolean => {
  const field = fields.find(
    (candidate) => candidate.kind === "builtin" && candidate.id === id
  );
  return field === undefined || field.enabled;
};

const geojsonFeature = (
  farm: ReturnType<typeof geojsonFarms>[number],
  fields: readonly UploadField[],
  t: TFunction,
  language: TemplateLanguage
) => {
  const associationEveryFarm = mustFillEveryFarm(fields, "association");
  const withDocument = mustFillEveryFarm(fields, "documents");
  const properties: Record<string, TemplateCell> = {
    id: farm.id,
    ProducerName: farm.producerName,
    productionDate: farm.productionDate,
    productionQuantity: farm.productionQuantity,
    productionQuantityUnit: EXAMPLE_PRODUCTION_UNIT,
    cropType: t("common:uploadExamples:crop", { lng: language }),
    Area: farm.area,
  };
  if (builtinEnabled(fields, "region")) properties.region = farm.region;
  if (builtinEnabled(fields, "association")) {
    properties.association =
      farm.association ?? (associationEveryFarm ? EXAMPLE_ASSOCIATION : null);
  }
  if (withDocument) {
    properties.documentName1 = t("common:uploadExamples:documentName", {
      lng: language,
    });
    properties.documentUrl1 = documentUrl(farm);
  }
  for (const field of customFieldsOf(fields)) {
    properties[field.id] = customValue(field, farm, t, language, dayAsIso);
  }
  return { type: "Feature", properties, geometry: farm.geometry };
};

/** The attributes the static Shapefile example fills on every feature. */
export const SHAPEFILE_EXAMPLE_ATTRIBUTES: ReadonlySet<string> = new Set([
  "producerName",
  "productionDate",
  "productionQuantity",
  "productionQuantityUnit",
  "cropType",
  "region",
]);

/** Whether the static Shapefile example uploads: it fills every required attribute. */
export const shapefileExampleUploads = (
  fields: readonly UploadField[]
): boolean =>
  geoAttributeColumns(fields)
    .filter((column) => column.required)
    .every((column) => SHAPEFILE_EXAMPLE_ATTRIBUTES.has(column.column));

interface BuildContext {
  fields: readonly UploadField[];
  country: string;
  t: TFunction;
  language: TemplateLanguage;
}

/** A generated template or example, with the name it is saved under. */
export const buildCountryFile = async (
  file: CountryFile,
  { fields, country, t, language }: BuildContext
): Promise<{ blob: Blob; name: string }> => {
  if (file === "exampleGeojson") {
    const collection = {
      type: "FeatureCollection",
      features: geojsonFarms(country).map((farm) =>
        geojsonFeature(farm, fields, t, language)
      ),
    };
    return {
      blob: new Blob([`${JSON.stringify(collection, null, 2)}\n`], {
        type: "application/geo+json",
      }),
      name: exampleFileName(file, country, language),
    };
  }
  const variant = VARIANT[file];
  const columns = templateColumns(fields, variant, t, language);

  if (file === "template" || file === "templateGeo") {
    return {
      blob: await buildUploadTemplate(columns, t, language),
      name: uploadTemplateFileName(country, language, variant),
    };
  }
  const rows = exampleRows(columns, exampleFarms(file, country), t, language, fields);
  return {
    blob: await buildUploadTemplate(columns, t, language, rows),
    name: exampleFileName(file, country, language),
  };
};
