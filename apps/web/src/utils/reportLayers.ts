import type { LayerAnalysisMapResults, MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { groupLayersByCategory, layerCategory } from "./layerResults";

/** A layer of the report, its category (null when unknown) and the farms' values. */
export interface ReportLayer {
  /** The layer's id and category id, as in `map` (to group it by category). */
  id: number;
  categoryId: string;
  map: MapData;
  category: LayerCategory | null;
  results: LayerAnalysisMapResults;
}

/**
 * The report's layers, grouped by category: one per layer with results, with its
 * metadata from `mapsData` and its category from `categories` (null when unknown).
 * Without @react-pdf: the page computes the summary from it on the main thread.
 */
export const reportLayerGroups = (
  results: LayerAnalysisMapResults[],
  mapsData: MapData[],
  categories: LayerCategory[]
) => {
  const layers: ReportLayer[] = results.map((layerResults) => {
    const map = mapsData.find((m) => m.id === layerResults.mapId);
    if (!map)
      throw new Error(`Map data not found for map ${layerResults.mapId}`);
    return {
      id: map.id,
      categoryId: map.categoryId,
      map,
      category: layerCategory(map, categories),
      results: layerResults,
    };
  });
  return groupLayersByCategory(layers, categories);
};
