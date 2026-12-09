import { flatten } from "lodash";
import { TFunction } from "i18next";
import { FarmData } from "@/interfaces/Farm";
import {
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { UploadField } from "@/interfaces/UploadField";
import { areaHectares } from "./download";
import { formatOverlapPercentage } from "./numbers";
import { findingPercentCell, layerResultColumns } from "./layerCategories";
import { commentOf, type ResultComments } from "./resultComments";
import {
  SheetData,
  TEMPLATE_COLUMNS,
  TemplateColumn,
} from "./excel";
import {
  TemplateColumnSpec,
  mandatoryCoreColumns,
  templateColumns,
} from "./uploadTemplate";
import { getFarmGeoJsonGeometry } from "./geojson";

type Cell = SheetData["rows"][number][number];

// The most characters an Excel cell holds: a longer one would be cut
const EXCEL_CELL_MAX_LENGTH = 32767;

/** A farm whose coordinates don't fit an Excel cell: the GeoJSON export holds it. */
export class FarmTooLargeForExcelError extends Error {
  constructor(public farmId: string) {
    super(`Farm ${farmId}'s coordinates don't fit an Excel cell`);
  }
}

/**
 * The farm's geometry type and GeoJSON coordinates: `[lng, lat]` for a point, the
 * rings of a polygon, or the polygons of a farm of several parts.
 */
const getGeoJsonGeometryCells = (
  farm: FarmData
): { geometryType: string; coordinates: string } => {
  const geometry = getFarmGeoJsonGeometry(farm);
  const isEmpty =
    farm.polygon.type === "polygon" && !farm.polygon.details?.parts.length;
  const coordinates = isEmpty ? "" : JSON.stringify(geometry.coordinates);
  if (coordinates.length > EXCEL_CELL_MAX_LENGTH) {
    throw new FarmTooLargeForExcelError(farm.id);
  }
  return { geometryType: geometry.type, coordinates };
};

const isTemplateColumn = (key: string): key is TemplateColumn =>
  (TEMPLATE_COLUMNS as readonly string[]).includes(key);

/**
 * The farm columns of an export: the country's generated upload template with
 * coordinates, or today's fixed one when its fields could not be loaded.
 */
export const exportColumns = (
  fields: readonly UploadField[] | null,
  t: TFunction,
  language: string
): TemplateColumnSpec[] => {
  const lang = language === "en" ? "en" : "es";
  if (fields) return templateColumns(fields, "coordinates", t, lang);
  const mandatory = mandatoryCoreColumns("coordinates");
  return TEMPLATE_COLUMNS.map((column) => ({
    key: column,
    header: t(`common:uploadTemplate:columns:${column}`, { lng: lang }),
    example: t(`common:uploadTemplate:examples:${column}`, { lng: lang }),
    mandatory: mandatory.has(column),
    textFormat: false,
  }));
};

/**
 * A farm in the export's columns, so an export can be uploaded again. Quantity,
 * area and the values of number custom fields are numbers, so they read the same
 * in any language.
 */
export const farmToTemplateRow = (
  farm: FarmData,
  columns: readonly TemplateColumnSpec[]
): Cell[] => {
  const { geometryType, coordinates } = getGeoJsonGeometryCells(farm);
  const values: Record<TemplateColumn, Cell> = {
    id: farm.id,
    producerName: farm.producer,
    productionDate: farm.productionPeriod.start,
    productionDateEnd:
      farm.productionPeriod.end !== farm.productionPeriod.start
        ? farm.productionPeriod.end
        : "",
    productionQuantity: farm.production,
    productionQuantityUnit: farm.productionQuantityUnit || "",
    region: farm.region || "",
    coordinatesFormat: "GeoJSON",
    geometryType,
    farmCoordinates: coordinates,
    // In hectares, not rounded: an upload takes 0 as a missing area and gives
    // the point 4 ha, so a small point must keep its exact area. Empty when the
    // API could not compute it (null or -1) and when the point's area was assumed.
    area: areaHectares(farm) ?? "",
    cropType: farm.cropType,
    association: farm.association || "",
    documentName1: farm.documents[0]?.name || "",
    documentUrl1: farm.documents[0]?.url || "",
    documentName2: farm.documents[1]?.name || "",
    documentUrl2: farm.documents[1]?.url || "",
    documentName3: farm.documents[2]?.name || "",
    documentUrl3: farm.documents[2]?.url || "",
  };
  return columns.map((column) =>
    isTemplateColumn(column.key)
      ? values[column.key]
      : (farm.attributes[column.key] ?? "")
  );
};

/**
 * The upload template's 3 header rows (mandatory marks, headers and examples) over
 * the export's columns, so an export can be uploaded again.
 */
export const exportTemplateRows = (
  columns: readonly TemplateColumnSpec[],
  t: TFunction,
  language: string
): Cell[][] => {
  const mark = t("common:uploadTemplate:mandatory", { lng: language });
  return [
    columns.map((column) => (column.mandatory ? mark : "")),
    columns.map((column) => column.header),
    columns.map((column) => column.example),
  ];
};

export const buildPolygonValidationSheets = async (
  farmsData: FarmData[],
  validFarmsData: FarmData[],
  inconsistencies: InconsistentPolygonData[],
  farmsStatus: ValidateFarmsResponse["farmResults"],
  t: TFunction<"translation", undefined>,
  language: string,
  fields: readonly UploadField[] | null
): Promise<Record<string, SheetData>> => {
  const templateColumnSpecs = exportColumns(fields, t, language);
  const validatedPolygonsParsedData = validFarmsData.map((farm) => {
    const farmStatus =
      farmsStatus.find((f) => f.farmId === farm.id)?.status || "";
    return [...farmToTemplateRow(farm, templateColumnSpecs), farmStatus];
  });
  // After the template's columns and the inconsistency type
  const percentageColumn = templateColumnSpecs.length + 1;
  const percentagesMerges: SheetData["merges"] = [];
  const inconsistenciesParsedData = flatten(
    inconsistencies.map((item, idx) => {
      let rowNumber = 3;
      for (let i = 0; i < idx; i++) {
        rowNumber += inconsistencies[i].farmIds.length;
      }

      percentagesMerges.push({
        s: { r: rowNumber, c: percentageColumn },
        e: { r: rowNumber + item.farmIds.length - 1, c: percentageColumn },
      });
      return item.farmIds.map((farmId) => {
        const farm = farmsData.find((farm) => farm.id === farmId)!;
        return [
          ...farmToTemplateRow(farm, templateColumnSpecs),
          t(`polygonValidation:inconsistenciesTypes:${item.type}`),
          item.type === "overlap"
            ? formatOverlapPercentage(item.data.percentage, language)
            : "",
        ];
      });
    })
  );

  const templateHeadersRows = exportTemplateRows(
    templateColumnSpecs,
    t,
    language
  );

  const validPolygonsHeaders: Cell[][] = [[], [], []];
  validPolygonsHeaders[0].push(...templateHeadersRows[0]);
  validPolygonsHeaders[1].push(
    ...templateHeadersRows[1],
    "Resultado Validación\nValidation Result"
  );
  validPolygonsHeaders[2].push(...templateHeadersRows[2], "VALID");

  const inconsistenciesHeaders: Cell[][] = [[], [], []];
  inconsistenciesHeaders[0].push(...templateHeadersRows[0]);
  inconsistenciesHeaders[1].push(
    ...templateHeadersRows[1],
    "Tipo de Inconsistencia\nType of Inconsistency",
    "Porcentaje de Traslape\nOverlap Percentage"
  );
  inconsistenciesHeaders[2].push(
    ...templateHeadersRows[2],
    t(`polygonValidation:inconsistenciesTypes:overlap`),
    "5%"
  );

  return {
    [t("polygonValidation:export:validSheet")]: {
      rows: [...validPolygonsHeaders, ...validatedPolygonsParsedData],
    },
    [t("polygonValidation:export:inconsistentSheet")]: {
      rows: [...inconsistenciesHeaders, ...inconsistenciesParsedData],
      merges: percentagesMerges,
    },
  };
};

/**
 * The layer analysis as one sheet: the template's columns, then two per analysed
 * layer, headed in the user's language after the category and the layer: the
 * finding, as a number in percent ("No data" as text), and the result label.
 * `availableMaps` are the analysed layers (see layerResultColumns). When a farm has a
 * comment, a last column carries it, after the columns an upload reads.
 */
export const buildLayerSheets = async (
  farmsData: FarmData[],
  territorialAnalysisResults: LayerAnalysisMapResults[],
  availableMaps: MapData[],
  categories: LayerCategory[],
  t: TFunction,
  language: string,
  fields: readonly UploadField[] | null,
  comments: ResultComments = {}
): Promise<Record<string, SheetData>> => {
  const templateColumnSpecs = exportColumns(fields, t, language);
  const columns = layerResultColumns(
    territorialAnalysisResults,
    availableMaps,
    categories,
    t,
    language
  );

  const withComments = farmsData.some(({ id }) => !!commentOf(comments, id));

  const polygonsParsedData = farmsData.map((farm) => [
    ...farmToTemplateRow(farm, templateColumnSpecs),
    ...columns.flatMap(({ result }) => {
      const farmResult = result(farm);
      return [findingPercentCell(farmResult), farmResult.label];
    }),
    ...(withComments ? [commentOf(comments, farm.id) ?? ""] : []),
  ]);

  const templateHeadersRows = exportTemplateRows(
    templateColumnSpecs,
    t,
    language
  );

  // All 3 rows: an upload skips them, so the first farm must start on row 4
  const resultsHeaders: Cell[][] = [[], [], []];
  resultsHeaders[0].push(...templateHeadersRows[0]);
  resultsHeaders[1].push(
    ...templateHeadersRows[1],
    ...columns.flatMap(({ findingHeader, resultHeader }) => [
      findingHeader,
      resultHeader,
    ]),
    ...(withComments ? [t("common:layerResults:commentHeader")] : [])
  );
  resultsHeaders[2].push(...templateHeadersRows[2]);

  return {
    [t("common:layerResults:sheetName")]: {
      rows: [...resultsHeaders, ...polygonsParsedData],
    },
  };
};
