import { useContext, useMemo } from "react";
import { DataContext } from "@/context/DataContext";
import { useSearchParams } from "next/navigation";
import { layerLabel } from "@/utils/layerLabel";

export const useSelectedMap = () => {
  const {
    territorialAnalysisParams: { selectedMaps },
  } = useContext(DataContext);

  const searchParams = useSearchParams();

  return useMemo(() => {
    const selectedMap =
      selectedMaps.find(
        (map) => map.id === Number(searchParams.get("selectedMap"))
      ) ?? selectedMaps[0];
    return {
      id: selectedMap?.id ?? null,
      name: selectedMap?.name ?? "",
      alias: selectedMap ? layerLabel(selectedMap, "short") : "",
      baseline: selectedMap?.baseline ?? null,
      comparedAgainst: selectedMap?.comparedAgainst ?? null,
      periodStart: selectedMap?.periodStart ?? null,
      periodEnd: selectedMap?.periodEnd ?? null,
      version: selectedMap?.version ?? null,
    };
  }, [selectedMaps, searchParams]);
};
