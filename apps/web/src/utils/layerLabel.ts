import type { MapData } from "@/interfaces/LayerAnalysis";

type LayerName = Pick<MapData, "id" | "name" | "alias">;

/** Display a layer even when metadata for the current language is missing. */
export const layerLabel = (
  map: LayerName,
  style: "full" | "short" = "full"
): string => {
  const name = map.name?.trim();
  const alias = map.alias?.trim();
  if (style === "short") return alias || name || String(map.id);
  if (name && alias && name !== alias) return `${name} (${alias})`;
  return name || alias || String(map.id);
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
