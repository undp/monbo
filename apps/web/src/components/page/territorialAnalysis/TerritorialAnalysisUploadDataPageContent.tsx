"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { generateFarmsData } from "@/api/farms";
import { useUploadReports } from "@/hooks/useUploadReports";
import {
  DataContext,
  initialReportGenerationParams,
  readFlowGeneration,
  readSelectedCountry,
} from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { LoadingScreen } from "@/components/reusable/LoadingScreen";
import { UploadPageContent } from "@/components/page/uploadData/UploadPageContent";
import { FarmsUploadStep } from "@/components/page/uploadData/FarmsUploadStep";
import { useUploadSources } from "@/components/page/uploadData/useUploadSources";
import { FarmRow } from "@/interfaces/FarmRow";
import { DropAnalysisModal } from "@/components/reusable/Modals/DropAnalysisModal";
import { localizedPath } from "@/utils/languageChange";
import { parseFailureNotice } from "@/utils/parseFailureNotice";

const LAYERS_PAGE = "/territorial-analysis/layers";

/**
 * Stage 2's upload: the flow's list of polygons, as on stage 1. "Continuar" takes
 * the user to the layers; it starts no analysis. The list is parsed only when it
 * changed since the loaded farms were parsed from it: then the new farms replace
 * them, and every result of the earlier farms is dropped. Unchanged, the farms
 * and their results stay.
 */
export function TerritorialAnalysisUploadDataPageContent() {
  const [loading, setLoading] = useState(false);
  const [pendingRows, setPendingRows] = useState<FarmRow[] | null>(null);
  const { openSnackbar } = useContext(SnackbarContext);
  const {
    farmsData,
    setFarmsData,
    polygonsValidationResults,
    setPolygonsValidationResults,
    territorialAnalysisResults,
    setTerritorialAnalysisResults,
    setResultComments,
    setAnalysisOutdated,
    setReportGenerationParams,
    uploadSourcesRevision,
    farmsSourcesRevision,
    setFarmsSourcesRevision,
    setFarmsReportId,
    selectedCountry,
    refreshUploadReports,
  } = useContext(DataContext);
  const { chosen: chosenReport } = useUploadReports();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  // A parser response that arrives after the page was left is dropped.
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const toLayers = useCallback(
    () => router.push(localizedPath(LAYERS_PAGE, i18n.language)),
    [router, i18n.language]
  );

  const parseFarms = useCallback(
    async (rows: FarmRow[]) => {
      const generation = readFlowGeneration();
      // The list as it is now: the farms parsed from it remember which one
      const revision = uploadSourcesRevision;
      const report = chosenReport?.id ?? null;
      setLoading(true);
      try {
        // The upload has no country column: every farm is in the analysis country.
        const results = await generateFarmsData(
          rows.map((row) => ({ ...row, country: selectedCountry })),
          i18n.language,
          { country: selectedCountry, module: "deforestation-analysis" },
          report
        );
        // Left meanwhile, or started over: don't bring the farms back.
        if (!mountedRef.current) return;
        if (readFlowGeneration() !== generation) {
          setLoading(false);
          return;
        }
        // The country can change while the parser request is in flight.
        setFarmsData(
          results.map((farm) => ({
            ...farm,
            country: readSelectedCountry() ?? farm.country,
          }))
        );
        setFarmsSourcesRevision(revision);
        setFarmsReportId(report);
        // A validation or an analysis of the earlier farms doesn't describe these:
        // without the validation, stage 1 shows as not done and no farm is hidden
        // as invalid. The layers and subset chosen (the draft) are kept.
        setPolygonsValidationResults(null);
        setTerritorialAnalysisResults(null);
        setResultComments({});
        setAnalysisOutdated(false);
        setReportGenerationParams(initialReportGenerationParams);
        toLayers();
      } catch (error) {
        console.error(error);
        if (!mountedRef.current) return;
        openSnackbar({
          message: await parseFailureNotice({
            error,
            t,
            language: i18n.language,
            chosenReport,
            refreshUploadReports,
          }),
          type: "error",
        });
        setLoading(false);
      }
    },
    [
      uploadSourcesRevision,
      selectedCountry,
      i18n.language,
      setFarmsData,
      setFarmsSourcesRevision,
      setFarmsReportId,
      chosenReport,
      refreshUploadReports,
      setPolygonsValidationResults,
      setTerritorialAnalysisResults,
      setResultComments,
      setAnalysisOutdated,
      setReportGenerationParams,
      toLayers,
      openSnackbar,
      t,
    ]
  );

  const onContinue = useCallback(
    (rows: FarmRow[]) => {
      // The loaded farms come from this very list: nothing to parse again.
      if (farmsData && farmsSourcesRevision === uploadSourcesRevision) {
        toLayers();
        return;
      }
      if (territorialAnalysisResults) {
        setPendingRows(rows);
        return;
      }
      void parseFarms(rows);
    },
    [
      farmsData,
      farmsSourcesRevision,
      uploadSourcesRevision,
      territorialAnalysisResults,
      toLayers,
      parseFarms,
    ]
  );

  const confirmListChange = () => {
    if (!pendingRows) return;
    setPendingRows(null);
    void parseFarms(pendingRows);
  };

  const upload = useUploadSources(selectedCountry, { kept: true });

  if (loading)
    return (
      <LoadingScreen text={t("territorialAnalysis:uploadDataPage:loadingText")} />
    );

  return (
    <UploadPageContent
      title={t("territorialAnalysis:uploadDataPage:title")}
      subtitle={t(
        farmsData
          ? "territorialAnalysis:uploadDataPage:uploadSubtitle"
          : "territorialAnalysis:uploadDataPage:uploadSubtitleEmpty"
      )}
    >
      <FarmsUploadStep
        variant="page"
        upload={upload}
        country={selectedCountry}
        submitLabel={t("territorialAnalysis:uploadDataPage:chooseLayers")}
        onSubmit={onContinue}
        // Emptying the list doesn't drop the farms loaded from it on its own
      />
      <DropAnalysisModal
        open={pendingRows !== null}
        description={t(polygonsValidationResults ? "common:dropAnalysis:listChanged" : "common:dropAnalysis:listChangedAnalysisOnly")}
        onConfirm={confirmListChange}
        onCancel={() => setPendingRows(null)}
      />
    </UploadPageContent>
  );
}
