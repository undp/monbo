import { TFunction } from "i18next";
import { FarmData } from "@/interfaces/Farm";
import { AS_TEXT } from "@/utils/asText";
import { formatNumber } from "@/utils/numbers";
import type { GeometryInconsistency } from "@/utils/validationResults";

type Translate = TFunction<"translation", undefined>;

export interface GeometryErrorPoint {
  lat: number;
  lng: number;
}

const NUMBER = "-?\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?";
const PLACE = new RegExp(`\\[\\s*(${NUMBER})\\s+(${NUMBER})\\s*\\]\\s*$`, "i");
const METRES_PER_DEGREE = 111320;
const MIN_ERROR_RADIUS = 3;

const hasReason = (
  inconsistency: GeometryInconsistency
): inconsistency is Extract<GeometryInconsistency, { data: { reason: string } }> =>
  "reason" in (inconsistency.data ?? {});

/** GEOS ends its reason with the error's place, "[x y]": longitude, then latitude. */
export const geometryErrorPoint = (
  inconsistency: GeometryInconsistency
): GeometryErrorPoint | null => {
  if (inconsistency.type === "empty_polygon" || !hasReason(inconsistency)) return null;
  const match = PLACE.exec(inconsistency.data.reason);
  if (!match) return null;
  const x = Number(match[1]);
  const y = Number(match[2]);
  if (Math.abs(y) > 90 || Math.abs(x) > 180) return null;
  return { lat: y, lng: x };
};

/** A disc for the error's place that shows at the zoom that fits the farm. */
export const errorPointRadius = (farm: FarmData): number => {
  if (farm.polygon.type !== "polygon") return MIN_ERROR_RADIUS;
  const points = (farm.polygon.details?.parts ?? []).flatMap(({ exterior }) => exterior);
  if (points.length === 0) return MIN_ERROR_RADIUS;
  const lats = points.map(({ lat }) => lat);
  const lngs = points.map(({ lng }) => lng);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const midLat = ((south + north) / 2) * (Math.PI / 180);
  const height = (north - south) * METRES_PER_DEGREE;
  const width = (Math.max(...lngs) - Math.min(...lngs)) * METRES_PER_DEGREE * Math.cos(midLat);
  const diagonal = Math.hypot(height, width);
  return Math.max(MIN_ERROR_RADIUS, diagonal / 30);
};

const isSelfIntersection = (inconsistency: GeometryInconsistency) =>
  inconsistency.type === "invalid_geometry" &&
  inconsistency.data.reason.toLowerCase().includes("self-intersection");

/** What a geometry error means, in words: the API's reason is GEOS's text. */
export const geometryErrorText = (
  inconsistency: GeometryInconsistency,
  t: Translate
) => {
  if (inconsistency.type === "polygon_with_holes")
    return t("polygonValidation:results:status:hasHoles");
  if (inconsistency.type === "empty_polygon")
    return t("polygonValidation:results:status:emptyPolygon");
  if (!hasReason(inconsistency))
    return t("polygonValidation:results:status:invalidGeometry");
  const reason = inconsistency.data.reason.toLowerCase();
  if (isSelfIntersection(inconsistency))
    return t("polygonValidation:results:status:selfIntersection");
  if (reason.startsWith("too few points"))
    return t("polygonValidation:results:status:tooFewPoints");
  if (reason.startsWith("hole lies outside shell"))
    return t("polygonValidation:results:status:holeOutside");
  return t("polygonValidation:results:status:invalidGeometry");
};

/** The error with its place, when the reason has one. */
export const geometryErrorDetail = (
  inconsistency: GeometryInconsistency,
  t: Translate,
  language: string
): string => {
  const point = geometryErrorPoint(inconsistency);
  if (!point) return geometryErrorText(inconsistency, t);
  const place = {
    lat: formatNumber(point.lat, 5, language),
    lng: formatNumber(point.lng, 5, language),
    ...AS_TEXT,
  };
  if (isSelfIntersection(inconsistency))
    return t("polygonValidation:results:status:selfIntersectionAt", place);
  return `${geometryErrorText(inconsistency, t)}. ${t(
    "polygonValidation:results:status:errorAt",
    place
  )}`;
};
