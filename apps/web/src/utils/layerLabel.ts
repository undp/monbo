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
