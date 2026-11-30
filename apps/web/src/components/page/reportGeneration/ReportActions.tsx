"use client";

import { useCallback, useContext, useRef, useState } from "react";
import { Box, Button } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useTranslation } from "react-i18next";
import { ReportContext } from "@/context/ReportContext";
import { useReportDownload } from "@/hooks/useReportDownload";
import { useReportPreviewRequest } from "@/hooks/useReportPreviewRequest";
import { FlowBottomBar } from "@/components/page/flow/FlowBottomBar";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { ZipProgress } from "./ZipProgress";
import { DownloadFormatModal } from "./DownloadFormatModal";

/**
 * The page's footer bar: "Generar vista previa" renders the preview of the current
 * choice (and is off, saying why, when there is nothing to render or it is already
 * shown), and "Descargar" opens the format modal for the current choice, with or
 * without a preview. The ZIP progress and the format modal sit outside the bar:
 * its stacking context would cap the progress card under the app header.
 */
export const ReportActions: React.FC = () => {
  const { t } = useTranslation();
  const { previewState, isPreviewCurrent, farmCount } = useContext(ReportContext);
  const { missing, request: onPreview } = useReportPreviewRequest();
  const { downloadLargeReport } = useReportDownload();
  const [isModalOpen, setIsModalOpen] = useState(false);
  // A large report's ZIP job: farms done, and how to cancel it.
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const zipJob = useRef<AbortController | null>(null);

  // While the current choice renders the button is off too: the panel shows it
  const reason = missing ?? (isPreviewCurrent && previewState === "ready" ? "upToDate" : null);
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

  return (
    <>
      <FlowBottomBar
        label={t("reportGeneration:actions.barLabel")}
        action={
          <Box sx={{ display: "flex", gap: 1.5 }}>
            <Button
              variant="contained"
              size="large"
              startIcon={<VisibilityOutlinedIcon />}
              disabled={!!reason || rendering}
              onClick={onPreview}
              aria-describedby={reason ? "report-preview-reason" : undefined}
              sx={{ flex: { xs: 1, sm: "none" } }}
            >
              {previewState === "idle"
                ? t("reportGeneration:actions.generatePreview")
                : t("reportGeneration:actions.updatePreview")}
            </Button>
            <Button
              variant="outlined"
              size="large"
              startIcon={<DownloadRoundedIcon />}
              disabled={!!missing || !!progress}
              onClick={() => setIsModalOpen(true)}
              sx={{ flex: { xs: 1, sm: "none" } }}
            >
              {t("reportGeneration:buttons:download")}
            </Button>
          </Box>
        }
      >
        {reason && (
          <Box
            id="report-preview-reason"
            component="p"
            sx={{ margin: 0, fontSize: 13, color: FLOW_COLORS.muted }}
          >
            {t(`reportGeneration:actions.${reason}`)}
          </Box>
        )}
      </FlowBottomBar>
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
