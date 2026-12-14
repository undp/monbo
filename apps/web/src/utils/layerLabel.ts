import type { MapData } from "@/interfaces/LayerAnalysis";
import { coverageYears } from "@/utils/layerCatalog";
import { formatNumber } from "@/utils/numbers";

type LayerName = Pick<MapData, "id" | "name" | "alias" | "periodStart" | "periodEnd">;

/** Display a layer even when metadata for the current language is missing. */
export const layerLabel = (
  map: LayerName,
  style: "full" | "short" = "full"
): string => {
  const name = map.name?.trim();
  const alias = map.alias?.trim();
  const years = alias ? coverageYears(map) : null;
  const shortName = alias && years ? `${alias} ${years}` : alias;
  if (style === "short") return shortName || name || String(map.id);
  if (name && alias && name !== alias) return `${name} (${shortName})`;
  return shortName || name || String(map.id);
};

/** "30 × 30 m" from a pixel size in meters, with the language's decimal separator; null if invalid. */
export const resolutionText = (pixelSize: number, language: string): string | null => {
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) return null;
  const size = formatNumber(pixelSize, 2, language);
  return `${size} × ${size} m`;
};

const RESOLUTION =
  /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(km|kil[oó]metros?|kilometers?|m|metros?|meters?)\b/i;
const MAX_TAG = 24;

/** "30 x 30 metros (correspondiente a…)" → "30 × 30 m"; other text cut at 24 characters. */
export const shortResolution = (text: string): string => {
  const match = RESOLUTION.exec(text);
  if (match) return `${match[1]} × ${match[2]} ${/^k/i.test(match[3]) ? "km" : "m"}`;
  return text.length > MAX_TAG ? `${text.slice(0, MAX_TAG - 1).trimEnd()}…` : text;
};

/** The admin's resolution text; only when it is empty, the one generated from the pixel size. */
export const layerResolution = (
  map: Pick<MapData, "resolution" | "pixelSize">,
  language: string
): string | null => map.resolution?.trim() || resolutionText(map.pixelSize, language);
