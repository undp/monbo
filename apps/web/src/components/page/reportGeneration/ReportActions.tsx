"use client";

import { useCallback, useContext, useRef, useState } from "react";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import PentagonOutlinedIcon from "@mui/icons-material/PentagonOutlined";
import { useTranslation } from "react-i18next";
import { ReportContext } from "@/context/ReportContext";
import { useReportDownload } from "@/hooks/useReportDownload";
import { useReportPreviewRequest } from "@/hooks/useReportPreviewRequest";
import { DataContext } from "@/context/DataContext";
import { StepFooter, type StepFooterAction } from "@/components/page/flow/StepFooter";
import { SummaryStat } from "@/components/page/flow/SummaryStat";
import { ZipProgress } from "./ZipProgress";
import { DownloadFormatModal } from "./DownloadFormatModal";

/**
 * The page's step footer: "Descargar reporte" opens the format modal for the current
 * choice, with or without a preview, and is always the filled button at the right;
 * "Actualizar vista previa" renders the preview of the current choice again (and is
 * off, saying why, when there is nothing to render or it is already shown).
 * The ZIP progress and the format modal sit outside the footer: its stacking context
 * would cap the progress card under the app header.
 */
export const ReportActions: React.FC = () => {
  const { t } = useTranslation();
  const { previewState, isPreviewCurrent, farmCount } = useContext(ReportContext);
  const {
    reportGenerationParams: { selectedFarms, selectedMaps },
  } = useContext(DataContext);
  const { missing, request: onPreview } = useReportPreviewRequest();
  const { downloadLargeReport } = useReportDownload();
  const [isModalOpen, setIsModalOpen] = useState(false);
  // A large report's ZIP job: farms done, and how to cancel it.
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const zipJob = useRef<AbortController | null>(null);

  // While the current choice renders the button is off too: the panel shows it
  const previewReady = isPreviewCurrent && previewState === "ready";
  const reason = missing ?? (previewReady ? "upToDate" : null);
  const reasonText = reason ? t(`reportGeneration:actions.${reason}`) : null;
  const rendering = isPreviewCurrent && previewState === "loading";

  const onDownloadLargeReport = useCallback(async () => {
    const controller = new AbortController();
    zipJob.current = controller;
    setProgress({ done: 0, total: farmCount });
    await downloadLargeReport(
      // Only this job's progress: a cancelled one may still report a farm.
      (done, total) => {
        if (zipJob.current === controller) setProgress({ done, total });
      },
      controller.signal
    );
    if (zipJob.current === controller) {
      zipJob.current = null;
      setProgress(null);
    }
  }, [farmCount, downloadLargeReport]);

  const download: StepFooterAction = {
    label: t("reportGeneration:actions.download"),
    onClick: () => setIsModalOpen(true),
    disabled: !!missing || !!progress,
    icon: "download",
  };
  const preview: StepFooterAction = {
    label: t("reportGeneration:actions.updatePreview"),
    shortLabel: t("reportGeneration:actions.updatePreviewShort"),
    onClick: onPreview,
    disabled: !!reason || rendering,
    icon: "preview",
  };

  return (
    <>
      <StepFooter
        label={t("reportGeneration:actions.barLabel")}
        counters={
          <>
            <SummaryStat
              icon={<PentagonOutlinedIcon fontSize="small" />}
              count={selectedFarms.length}
              label={t("reportGeneration:actions.polygonsLabel", {
                count: selectedFarms.length,
              })}
            />
            <SummaryStat
              icon={<LayersOutlinedIcon fontSize="small" />}
              count={selectedMaps.length}
              label={t("reportGeneration:actions.layersLabel", {
                count: selectedMaps.length,
              })}
            />
          </>
        }
        reason={reasonText}
        primary={download}
        secondary={preview}
      />
      {progress && (
        <ZipProgress
          done={progress.done}
          total={progress.total}
          onCancel={() => zipJob.current?.abort()}
        />
      )}
      <DownloadFormatModal
        isOpen={isModalOpen}
        handleClose={() => setIsModalOpen(false)}
        onDownloadLargeReport={onDownloadLargeReport}
      />
    </>
  );
};
