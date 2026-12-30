import { useCallback, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataContext } from "@/context/DataContext";
import { ReportContext } from "@/context/ReportContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { MapLayerChangedError } from "@/api/layerAnalysis";
import { sendUsageEvent } from "@/api/usageEvents";
import { COMPLETE_REPORT_FILE_NAME } from "@/hooks/useReportDownload";
import { useFarmsReport } from "@/hooks/useFarmsReport";

export type ShareStatus = "off" | "preparing" | "ready";

const canShareFiles = () =>
  typeof navigator !== "undefined" &&
  typeof navigator.share === "function" &&
  typeof navigator.canShare === "function";

/**
 * Prepares the complete report as a file while `enabled`, so that `share` can hand
 * it to the system share sheet in the same tap: the browser refuses a share that
 * starts after an asynchronous wait.
 */
export const useReportShare = ({
  enabled,
  onShared,
}: {
  enabled: boolean;
  onShared: () => void;
}): { status: ShareStatus; share: () => void } => {
  const { t } = useTranslation(["common"]);
  const { openSnackbar } = useContext(SnackbarContext);
  const {
    invalidateAnalysis,
    selectedCountry,
    reportGenerationParams: { selectedFarms },
  } = useContext(DataContext);
  const { report: reportType } = useFarmsReport();
  const { getCompleteReport } = useContext(ReportContext);
  const [prepared, setPrepared] = useState<{
    status: ShareStatus;
    file: File | null;
  }>({ status: "off", file: null });

  useEffect(() => {
    if (!enabled || !canShareFiles()) {
      setPrepared({ status: "off", file: null });
      return;
    }
    let active = true;
    setPrepared({ status: "preparing", file: null });
    getCompleteReport()
      .then((blob) => {
        if (!active) return;
        const file = new File([blob], COMPLETE_REPORT_FILE_NAME, { type: "application/pdf" });
        setPrepared(
          navigator.canShare({ files: [file] })
            ? { status: "ready", file }
            : { status: "off", file: null }
        );
      })
      .catch((error) => {
        if (!active) return;
        setPrepared({ status: "off", file: null });
        if (error instanceof MapLayerChangedError) invalidateAnalysis();
      });
    return () => {
      active = false;
    };
  }, [enabled, getCompleteReport, invalidateAnalysis]);

  const share = useCallback(() => {
    const { file } = prepared;
    if (!file) return;
    const report = (outcome: "ok" | "error") =>
      sendUsageEvent(
        {
          type: "report_shared",
          outcome,
          farms: selectedFarms.length,
          ...(reportType && !reportType.builtin ? { report: reportType.id } : {}),
        },
        selectedCountry
      );
    navigator
      .share({ files: [file] })
      .then(() => {
        report("ok");
        onShared();
      })
      .catch((error) => {
        if (error?.name === "AbortError") return;
        console.error("Error sharing the report:", error);
        report("error");
        openSnackbar({
          message: t("common:snackbarAlerts:errorSharingReport"),
          type: "error",
        });
      });
  }, [
    prepared,
    selectedFarms.length,
    selectedCountry,
    reportType,
    onShared,
    openSnackbar,
    t,
  ]);

  return { status: prepared.status, share };
};
