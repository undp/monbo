import { useMemo } from "react";
import { groupFarmsByResult } from "@/utils/layerResults";
import { useLayerRules } from "./useLayerRules";
import { useVisibleDataForAnalysisPage } from "./useVisibleDataForAnalysisPage";

/**
 * Per layer, how many farms have each result under the layer's category, or null
 * when every farm is `unknown` (no result or not assessable) or the layer's
 * category is missing. The three counts add up to the farms.
 */
export const useResultCountsByMap = () => {
  const { farmsData, territorialAnalysisResults } = useVisibleDataForAnalysisPage();
  const readLayer = useLayerRules();

  return useMemo(
    () =>
      territorialAnalysisResults.map(({ mapId, farmResults }) => {
        const { category, rule, layer } = readLayer(mapId);
        const groups = groupFarmsByResult(farmsData, { farmResults }, rule, layer);
        return {
          mapId,
          attr: `map_${mapId}`,
          category,
          counts:
            groups.unknown.length === farmsData.length
              ? null
              : {
                  ok: groups.ok.length,
                  flagged: groups.flagged.length,
                  unknown: groups.unknown.length,
                },
        };
      }),
    [farmsData, territorialAnalysisResults, readLayer]
  );
};
