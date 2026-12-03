import { DataContext, DataContextValue } from "@/context/DataContext";
import { FarmData } from "@/interfaces/Farm";
import { useContext, useMemo } from "react";

type ReturnType = {
  farmsData: FarmData[];
  territorialAnalysisResults: NonNullable<
    DataContextValue["territorialAnalysisResults"]
  >;
};

export const useVisibleDataForAnalysisPage = (): ReturnType => {
  const {
    farmsData,
    territorialAnalysisParams: { selectedMaps, excludedFarms },
    territorialAnalysisResults,
  } = useContext(DataContext);

  // The analysis never had the farms it left out, whatever their status is now
  const visibleFarms = useMemo<FarmData[]>(() => {
    if (!farmsData || !territorialAnalysisResults) return [];

    const excludedIds = new Set(excludedFarms.map(({ farmId }) => farmId));
    return farmsData.filter((f) => !excludedIds.has(f.id));
  }, [farmsData, territorialAnalysisResults, excludedFarms]);

  // Filter the analysis results to show only the ones for the selected maps, because analysis could had been done for more maps under the hood
  const visibleResults = useMemo<
    NonNullable<DataContextValue["territorialAnalysisResults"]>
  >(() => {
    if (!territorialAnalysisResults) return [];

    return territorialAnalysisResults
      .filter(({ mapId }) => selectedMaps.some(({ id }) => id === mapId))
      .map(({ farmResults, ...mapResults }) => ({
        // Keeps `version`: report images are checked against it.
        ...mapResults,
        farmResults: farmResults.filter(({ farmId }) =>
          visibleFarms.some(({ id }) => id === farmId)
        ),
      }));
  }, [territorialAnalysisResults, selectedMaps, visibleFarms]);

  return {
    farmsData: visibleFarms,
    territorialAnalysisResults: visibleResults,
  };
};
