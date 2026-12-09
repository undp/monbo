import { useCallback, useContext } from "react";
import { DataContext } from "@/context/DataContext";
import { withoutComment } from "@/utils/resultComments";
import { withoutFarmRow } from "@/utils/uploadSources";
import { withoutFarm } from "@/utils/validationResults";

/**
 * Removes a farm from the flow's state, in the browser only: the loaded farms, the
 * upload list they came from, their results (the farm's overlaps are dropped with
 * it), its comment and, when one exists, the territorial analysis, which is marked outdated.
 */
export const useRemoveFarm = () => {
  const {
    farmsData,
    setFarmsData,
    setPolygonsValidationResults,
    uploadSources,
    setUploadSources,
    uploadSourcesRevision,
    farmsSourcesRevision,
    setFarmsSourcesRevision,
    territorialAnalysisResults,
    invalidateAnalysis,
    setResultComments,
  } = useContext(DataContext);

  return useCallback(
    (farmId: string) => {
      // Only a list the farms still match is edited; one changed since keeps its change
      if (farmsSourcesRevision === uploadSourcesRevision) {
        const left = withoutFarmRow(uploadSources, farmsData ?? [], farmId);
        if (left) {
          setUploadSources(left);
          // setUploadSources adds one to the revision: the farms keep matching the list
          setFarmsSourcesRevision(uploadSourcesRevision + 1);
        }
      }
      setFarmsData((prev) => prev?.filter(({ id }) => id !== farmId) ?? prev);
      setPolygonsValidationResults((prev) => (prev ? withoutFarm(prev, farmId) : prev));
      setResultComments((prev) => withoutComment(prev, farmId));
      if (territorialAnalysisResults) invalidateAnalysis();
    },
    [
      farmsData,
      setFarmsData,
      setPolygonsValidationResults,
      uploadSources,
      setUploadSources,
      uploadSourcesRevision,
      farmsSourcesRevision,
      setFarmsSourcesRevision,
      territorialAnalysisResults,
      invalidateAnalysis,
      setResultComments,
    ]
  );
};
