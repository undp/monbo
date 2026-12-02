import { useMemo } from "react";
import { groupFarmsByResult } from "@/utils/layerResults";
import { useLayerRules } from "./useLayerRules";
import { useVisibleDataForAnalysisPage } from "./useVisibleDataForAnalysisPage";

/**
 * Per layer, how many farms are `ok` under the layer's category, or null when no
 * farm of that layer has a result or every farm is not assessable (or the layer's
 * category is missing).
 */
export const useNoObservationsCountByMap = () => {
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
          count:
            groups.unknown.length === farmsData.length ? null : groups.ok.length,
        };
      }),
    [farmsData, territorialAnalysisResults, readLayer]
  );
};
