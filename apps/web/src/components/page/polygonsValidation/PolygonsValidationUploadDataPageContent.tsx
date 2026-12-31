"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { UploadPageContent } from "@/components/page/uploadData/UploadPageContent";
import { generateFarmsData } from "@/api/farms";
import { useUploadReports } from "@/hooks/useUploadReports";
import { validatePolygons } from "@/api/polygonValidation";
import {
  DataContext,
  initialReportGenerationParams,
  readFlowGeneration,
  readSelectedCountry,
} from "@/context/DataContext";
import { useRouter } from "next/navigation";
import { SnackbarContext } from "@/context/SnackbarContext";
import { LoadingScreen } from "@/components/reusable/LoadingScreen";
import { FarmsUploadStep } from "@/components/page/uploadData/FarmsUploadStep";
import { useUploadSources } from "@/components/page/uploadData/useUploadSources";
import { useTranslation } from "react-i18next";
import { getCountryName } from "@/utils/countries";
import { localizedPath } from "@/utils/languageChange";
import { FarmData } from "@/interfaces/Farm";
import { FarmRow } from "@/interfaces/FarmRow";
import { DropAnalysisModal } from "@/components/reusable/Modals/DropAnalysisModal";
import {
  ManualValidations,
  countByKind,
  farmValidationViews,
  manualValidationsOf,
  reconcileManualValidations,
} from "@/utils/validationResults";
import { parseFailureNotice } from "@/utils/parseFailureNotice";
import { validationRefusalMessage } from "@/utils/validationRefusal";

export function PolygonsValidationUploadDataPageContent() {
  const [loading, setLoading] = useState<boolean>(false);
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

  /** Validates the farms; true when the results were set. */
  const performValidationAnalysis = useCallback(
    async (
      data: FarmData[],
      validatedBefore: ManualValidations = new Map()
    ): Promise<boolean> => {
      setLoading(true);
      // The country the farms carry: it can change while the parser is in flight.
      const country = readSelectedCountry() ?? selectedCountry;
      const generation = readFlowGeneration();
      try {
        const validation = await validatePolygons(data, country);
        // The menu stays usable meanwhile: a response for another country or an
        // earlier flow must not be stored, or its alerts reach the analysis.
        const current = readSelectedCountry();
        if (current !== country || readFlowGeneration() !== generation) {
          if (mountedRef.current) setLoading(false);
          if (current !== country) {
            const name =
              getCountryName(current ?? "", i18n.language as "en" | "es") ??
              current ??
              "";
            openSnackbar({
              type: "info",
              message: t("common:countrySelection:validationCleared", {
                country: name,
              }),
            });
          }
          return false;
        }
        const { results: response, dropped } = reconcileManualValidations(
          validatedBefore,
          validation,
          data
        );
        setPolygonsValidationResults(response);
        router.push(localizedPath("/polygons-validation", i18n.language));
        const counts = countByKind(farmValidationViews(data, response));
        const toReview = counts.review + counts.error;
        const ready = t("polygonValidation:validationDone.readyCount", {
          count: counts.ready,
        });
        openSnackbar(
          toReview === 0
            ? {
                message: t("polygonValidation:validationDone.allReady", { ready }),
                type: "success",
              }
            : {
                message: t("polygonValidation:validationDone.someToReview", {
                  ready,
                  review: t("polygonValidation:validationDone.reviewCount", {
                    count: toReview,
                  }),
                }),
                type: "info",
              }
        );
        if (dropped > 0)
          openSnackbar({
            message: t("polygonValidation:manualValidationsDropped", {
              count: dropped,
            }),
            type: "warning",
          });
        return true;
      } catch (error) {
        console.error(error);
        openSnackbar({
          message: validationRefusalMessage(error, t),
          type: "error",
        });
        setLoading(false);
        return false;
      }
    },
    [setPolygonsValidationResults, router, openSnackbar, t, i18n.language, selectedCountry]
  );

  // The manual validations of a validation that failed: its results were
  // cleared with the earlier farms, so a retry takes them from here. Only within
  // the same flow and while the page is open: starting over, or leaving the page,
  // forgets them, and those farms need their review again.
  const pendingValidations = useRef<{
    generation: number;
    validations: ManualValidations;
  } | null>(null);

  const performFarmsGeneration = useCallback(
    async (data: Record<string, unknown>[]) => {
      const generation = readFlowGeneration();
      // The list as it is now: the farms parsed from it remember which one
      const revision = uploadSourcesRevision;
      const report = chosenReport?.id ?? null;
      // The farms validated by hand before "Agregar más polígonos", and what
      // they overlapped: kept only where nothing new overlaps them.
      const pending = pendingValidations.current;
      const validatedBefore = polygonsValidationResults
        ? manualValidationsOf(polygonsValidationResults, farmsData)
        : pending?.generation === generation
          ? pending.validations
          : new Map();
      try {
        // The upload has no country column: every farm is in the analysis country.
        const results = await generateFarmsData(
          data.map((row) => ({ ...row, country: selectedCountry })),
          i18n.language,
          { country: selectedCountry, module: "polygons-validation" },
          report
        );
        // Started over or left meanwhile: don't bring the farms back.
        if (!mountedRef.current || readFlowGeneration() !== generation) return;
        // The country can change while the parser request is in flight.
        const farms = results.map((farm) => ({
          ...farm,
          country: readSelectedCountry() ?? farm.country,
        }));
        setFarmsData(farms);
        setFarmsSourcesRevision(revision);
        setFarmsReportId(report);
        // The earlier results describe the earlier farms: if the validation
        // fails, no farm may show as ready without having been validated
        setPolygonsValidationResults(null);
        // An analysis of the earlier farms doesn't describe these
        setTerritorialAnalysisResults(null);
        setResultComments({});
        setAnalysisOutdated(false);
        setReportGenerationParams(initialReportGenerationParams);
        pendingValidations.current = { generation, validations: validatedBefore };
        if (await performValidationAnalysis(farms, validatedBefore))
          pendingValidations.current = null;
      } catch (error) {
        console.error(error);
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
        return;
      }
    },
    [
      openSnackbar,
      setFarmsData,
      setFarmsSourcesRevision,
      setFarmsReportId,
      chosenReport,
      refreshUploadReports,
      uploadSourcesRevision,
      setPolygonsValidationResults,
      setTerritorialAnalysisResults,
      setResultComments,
      setAnalysisOutdated,
      setReportGenerationParams,
      performValidationAnalysis,
      polygonsValidationResults,
      farmsData,
      t,
      i18n.language,
      selectedCountry,
    ]
  );

  const upload = useUploadSources(selectedCountry, { kept: true });

  const onUpload = useCallback(
    (rows: FarmRow[]) => {
      if (territorialAnalysisResults) {
        setPendingRows(rows);
        return;
      }
      setLoading(true);
      performFarmsGeneration(rows);
    },
    [performFarmsGeneration, territorialAnalysisResults]
  );

  const confirmRevalidate = () => {
    if (!pendingRows) return;
    setPendingRows(null);
    setLoading(true);
    performFarmsGeneration(pendingRows);
  };

  if (loading)
    return (
      <LoadingScreen text={t("polygonValidation:uploadDataPage:loadingText")} />
    );

  return (
    <UploadPageContent
      title={t("polygonValidation:uploadDataPage:title")}
      subtitle={t("polygonValidation:uploadDataPage:subtitle")}
    >
      <FarmsUploadStep
        variant="page"
        upload={upload}
        country={selectedCountry}
        submitLabel={t("polygonValidation:uploadDataPage:uploadStep:submit")}
        onSubmit={onUpload}
        // Emptying the list doesn't drop the farms loaded from it on its own
      />
      <DropAnalysisModal
        open={pendingRows !== null}
        description={t("common:dropAnalysis:revalidate")}
        onConfirm={confirmRevalidate}
        onCancel={() => setPendingRows(null)}
      />
    </UploadPageContent>
  );
}
