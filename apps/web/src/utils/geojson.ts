import { FarmData } from "@/interfaces/Farm";
import { Coordinates, PolygonPart } from "@/interfaces/Map";
import { GeoJsonData, GeoJsonFeature } from "@/hooks/useGeoJsonDownload";
import { getRowCommonDataAsObject } from "./download";
import { ValidateFarmsResponse } from "@/interfaces/PolygonValidation";
import {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { UploadField } from "@/interfaces/UploadField";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { TFunction } from "i18next";
import { layerResultColumns } from "./layerCategories";
import { commentOf, type ResultComments } from "./resultComments";

const toPositions = (ring: Coordinates[]) => ring.map(({ lng, lat }) => [lng, lat]);

// A part's rings: its exterior, then its holes
const toRings = (part: PolygonPart) =>
  [part.exterior, ...part.holes].map(toPositions);

/**
 * A farm's geometry as GeoJSON: a Point, a Polygon for a farm of one part and a
 * MultiPolygon for a farm of several, with the holes as inner rings.
 */
export const getFarmGeoJsonGeometry = (
  farm: FarmData
): GeoJsonFeature["geometry"] => {
  if (farm.polygon.type === "point") {
    const { lng, lat } = farm.polygon.details.center;
    return { type: "Point", coordinates: [lng, lat] };
  }
  const parts = farm.polygon.details?.parts ?? [];
  if (parts.length > 1) {
    return { type: "MultiPolygon", coordinates: parts.map(toRings) };
  }
  return { type: "Polygon", coordinates: parts.length ? toRings(parts[0]) : [[]] };
};

const TRACES_COORDINATE_DECIMALS = 6;

const roundCoordinate = (x: number) =>
  Math.round(x * 10 ** TRACES_COORDINATE_DECIMALS) / 10 ** TRACES_COORDINATE_DECIMALS;

const isSamePosition = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];

const toTracesRing = (ring: number[][]) => {
  const rounded = ring.map(([lng, lat]) => [roundCoordinate(lng), roundCoordinate(lat)]);
  const kept = rounded.filter(
    (p, i, all) => i === 0 || !isSamePosition(p, all[i - 1])
  );
  if (kept.length && !isSamePosition(kept[kept.length - 1], kept[0])) {
    kept.push(kept[0]);
  }
  return kept;
};

/**
 * The geometry as TRACES stores it: it truncates coordinates to 6 decimals and
 * rejects a ring with equal consecutive positions after that (its error 7), so we
 * round to 6 decimals and drop the vertices that collapse, keeping rings closed.
 */
export const toTracesGeometry = (
  geometry: GeoJsonFeature["geometry"]
): GeoJsonFeature["geometry"] => {
  switch (geometry.type) {
    case "Point":
      return { type: "Point", coordinates: geometry.coordinates.map(roundCoordinate) };
    case "Polygon":
      return { type: "Polygon", coordinates: geometry.coordinates.map(toTracesRing) };
    case "MultiPolygon":
      return {
        type: "MultiPolygon",
        coordinates: geometry.coordinates.map((part) => part.map(toTracesRing)),
      };
  }
};

export const generateGeoJsonFeature = (
  farm: FarmData,
  fields: UploadField[] | null = null
): GeoJsonFeature => {
  return {
    type: "Feature",
    properties: {
      ...getRowCommonDataAsObject(farm, fields),
    },
    geometry: getFarmGeoJsonGeometry(farm),
  };
};

export const generateGeoJsonFarmsDataWithPolygonsValidation = (
  farmsData: FarmData[],
  polygonsValidationResults: ValidateFarmsResponse,
  fields: UploadField[] | null = null
) => {
  const geoJsonData: GeoJsonData = {
    type: "FeatureCollection",
    features: farmsData.map((farm) => {
      const feature = generateGeoJsonFeature(farm, fields);
      return {
        ...feature,
        geometry: toTracesGeometry(feature.geometry),
        properties: {
          ...feature.properties,
          status:
            polygonsValidationResults?.farmResults.find(
              (f) => f.farmId === farm.id
            )?.status || "",
        },
      };
    }),
  };
  return geoJsonData;
};

/**
 * The farms as GeoJSON, each with two properties per analysed layer (its finding and
 * its result, read with the layer's category), named in the user's language after
 * the category and the layer. A farm with a comment gets it as one more property.
 */
export const generateGeoJsonFarmsDataWithLayerAnalysis = (
  farmsData: FarmData[],
  territorialAnalysisResults: Pick<
    LayerAnalysisMapResults,
    "mapId" | "farmResults"
  >[],
  availableMaps: MapData[],
  categories: LayerCategory[],
  t: TFunction,
  language?: string,
  fields: UploadField[] | null = null,
  comments: ResultComments = {}
) => {
  const columns = layerResultColumns(
    territorialAnalysisResults,
    availableMaps,
    categories,
    t,
    language
  );
  const geoJsonData: GeoJsonData = {
    type: "FeatureCollection",
    features: farmsData.map((farm) => {
      const feature = generateGeoJsonFeature(farm, fields);
      const results: Record<string, string> = {};
      columns.forEach(({ findingHeader, resultHeader, result }) => {
        const { findingText, label } = result(farm);
        results[findingHeader] = findingText;
        results[resultHeader] = label;
      });
      return {
        ...feature,
        geometry: toTracesGeometry(feature.geometry),
        properties: {
          ...feature.properties,
          ...results,
          ...(commentOf(comments, farm.id)
            ? {
                [t("common:layerResults:commentHeader")]: commentOf(comments, farm.id),
              }
            : {}),
        },
      };
    }),
  };
  return geoJsonData;
};
