"use client";

import React, { useContext, useState } from "react";
import { Alert, Box, Button } from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import { saveAs } from "file-saver";
import { useTranslation } from "react-i18next";
import { downloadAdminUsageEvents, type UsageReport } from "@/api/adminUsage";
import { AdminSessionContext } from "@/context/AdminSessionContext";

// Named here, not from Content-Disposition: the admin API is cross-origin and
// CORS would have to expose that header.
export const usageEventsFileName = (
  from: string,
  to: string,
  country: string | null
) => `monbo-usage-events_${from}_${to}${country ? `_${country}` : ""}.csv`;

type Props = {
  from: string;
  to: string;
  country: string | null;
  disabled: boolean;
  /** The report on screen for this range and country; null while it isn't loaded. */
  report: UsageReport | null;
  countryName: (code: string) => string;
};

export const UsageDownloads: React.FC<Props> = ({
  from,
  to,
  country,
  disabled,
  report,
  countryName,
}) => {
  const { t, i18n } = useTranslation();
  const { withToken } = useContext(AdminSessionContext);
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [buildingPdf, setBuildingPdf] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);

  const downloadEvents = async () => {
    setDownloading(true);
    setFailed(false);
    try {
      const blob = await withToken((token) =>
        downloadAdminUsageEvents(token, from, to, country)
      );
      saveAs(blob, usageEventsFileName(from, to, country));
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  };

  const downloadPdf = async () => {
    if (report === null) return;
    setBuildingPdf(true);
    setPdfFailed(false);
    try {
      // Loaded here so @react-pdf/renderer stays out of the admin page's bundle
      const { renderUsageReportPdf } = await import("@/utils/report/usage/render");
      const { usageReportFileName } = await import("@/utils/report/usage/usageReportPdf");
      const blob = await renderUsageReportPdf({
        report,
        country,
        countryName,
        t,
        language: i18n.language === "en" ? "en" : "es",
        generatedAt: new Date(),
      });
      saveAs(blob, usageReportFileName(report.from, report.to, country));
    } catch (error) {
      console.error(error);
      setPdfFailed(true);
    } finally {
      setBuildingPdf(false);
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        <Button
          variant="outlined"
          startIcon={<FileDownloadOutlinedIcon />}
          disabled={disabled || downloading}
          onClick={downloadEvents}
        >
          {t("admin:usage:downloads:events")}
        </Button>
        <Button
          variant="outlined"
          startIcon={<PictureAsPdfOutlinedIcon />}
          disabled={report === null || buildingPdf}
          onClick={downloadPdf}
        >
          {t("admin:usage:downloads:pdf")}
        </Button>
      </Box>
      {failed && (
        <Alert severity="error" sx={{ marginTop: 1 }}>
          {t("admin:usage:downloads:eventsError")}
        </Alert>
      )}
      {pdfFailed && (
        <Alert severity="error" sx={{ marginTop: 1 }}>
          {t("admin:usage:downloads:pdfError")}
        </Alert>
      )}
    </Box>
  );
};
