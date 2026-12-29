"use client";

import { useCallback, useContext, useState } from "react";
import { Box, Button } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import RadioButtonCheckedRoundedIcon from "@mui/icons-material/RadioButtonCheckedRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import { useTranslation } from "react-i18next";
import { BaseModal } from "@/components/reusable/BaseModal";
import { DataContext } from "@/context/DataContext";
import { ReportContext } from "@/context/ReportContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { useReportDownload } from "@/hooks/useReportDownload";
import { useReportShare } from "@/hooks/useReportShare";
import { useTouchScreen } from "@/hooks/useTouchScreen";
import { useGeoJsonDownload } from "@/hooks/useGeoJsonDownload";
import { useUploadFields } from "@/hooks/useUploadFields";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { generateGeoJsonFarmsDataWithLayerAnalysis } from "@/utils/geojson";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { formatNumber } from "@/utils/numbers";
import { AS_TEXT } from "@/utils/asText";

type PdfFormat = "combined" | "separated";
type Option = PdfFormat | "single" | "geojson";

interface CardProps {
  title: string;
  description: string;
  checked: boolean;
  onSelect: () => void;
}

const FormatCard: React.FC<CardProps> = ({ title, description, checked, onSelect }) => (
  <Box
    role="radio"
    aria-checked={checked}
    tabIndex={checked ? 0 : -1}
    data-format-card
    onClick={onSelect}
    onKeyDown={(event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        onSelect();
      }
    }}
    sx={{
      display: "flex",
      alignItems: "flex-start",
      gap: 1.25,
      padding: "14px 16px",
      borderRadius: "12px",
      border: "1.5px solid",
      borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.line,
      backgroundColor: checked ? FLOW_COLORS.blue25 : FLOW_COLORS.white,
      cursor: "pointer",
    }}
  >
    <Box aria-hidden sx={{ color: checked ? FLOW_COLORS.blue : FLOW_COLORS.muted, lineHeight: 0 }}>
      {checked ? <RadioButtonCheckedRoundedIcon /> : <RadioButtonUncheckedRoundedIcon />}
    </Box>
    <Box>
      <Box component="span" sx={{ display: "block", fontWeight: 700, color: FLOW_COLORS.ink }}>
        {title}
      </Box>
      <Box component="span" sx={{ display: "block", fontSize: 14, color: FLOW_COLORS.muted }}>
        {description}
      </Box>
    </Box>
  </Box>
);

interface Props {
  isOpen: boolean;
  handleClose: () => void;
  /** A large report's ZIP: built farm by farm by the page, with its progress. */
  onDownloadLargeReport: () => void;
}

/**
 * "Formato": one list with everything that can be downloaded. Several farms choose
 * one PDF, a PDF per farm or the GeoJSON; one farm, its PDF or the GeoJSON; a large
 * report, the ZIP of a PDF per farm (and says why it is the only PDF) or the GeoJSON.
 */
export const DownloadFormatModal: React.FC<Props> = ({
  isOpen,
  handleClose,
  onDownloadLargeReport,
}) => {
  const { t, i18n } = useTranslation();
  const {
    reportGenerationParams: { selectedFarms, selectedMaps, downloadType },
    setReportGenerationParams,
    availableCategories,
    resultComments,
  } = useContext(DataContext);
  const { isLarge, farmCount } = useContext(ReportContext);
  const { territorialAnalysisResults } = useVisibleDataForAnalysisPage();
  const { fields } = useUploadFields();
  const { openSnackbar } = useContext(SnackbarContext);
  const { downloadCompleteReport, downloadSeparatedReports } = useReportDownload();
  const downloadGeoJson = useGeoJsonDownload();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isGeoJson, setIsGeoJson] = useState(false);
  const touch = useTouchScreen();

  const single = selectedFarms.length === 1;
  const format: PdfFormat = downloadType ?? "combined";
  const pdfOptions: Option[] = isLarge
    ? ["separated"]
    : single
      ? ["single"]
      : ["combined", "separated"];
  const options: Option[] = [...pdfOptions, "geojson"];
  const option: Option = isGeoJson
    ? "geojson"
    : pdfOptions.length > 1
      ? format
      : pdfOptions[0];
  const choose = (value: Option) => {
    setIsGeoJson(value === "geojson");
    // A report with one PDF option leaves the split chosen for several polygons
    if (pdfOptions.length > 1 && (value === "combined" || value === "separated"))
      setReportGenerationParams((prev) => ({ ...prev, downloadType: value }));
  };

  const shareEnabled = isOpen && touch && (option === "single" || option === "combined");
  const { status: shareStatus, share } = useReportShare({
    enabled: shareEnabled,
    onShared: handleClose,
  });

  const onDownloadPdf = useCallback(async () => {
    if (isLarge) {
      handleClose();
      onDownloadLargeReport();
      return;
    }
    setIsDownloading(true);
    if (single || format === "combined") await downloadCompleteReport();
    else await downloadSeparatedReports();
    setIsDownloading(false);
    handleClose();
  }, [
    isLarge,
    single,
    format,
    handleClose,
    onDownloadLargeReport,
    downloadCompleteReport,
    downloadSeparatedReports,
  ]);

  const onDownloadGeoJson = useCallback(() => {
    try {
      const reportLayers = new Set(selectedMaps.map(({ id }) => id));
      downloadGeoJson(
        generateGeoJsonFarmsDataWithLayerAnalysis(
          selectedFarms,
          territorialAnalysisResults.filter(({ mapId }) => reportLayers.has(mapId)),
          selectedMaps,
          availableCategories,
          t,
          i18n.language,
          fields,
          resultComments
        ),
        "report.geojson"
      );
    } catch (error) {
      console.error("Error generating GeoJSON:", error);
      openSnackbar({
        message: t("common:snackbarAlerts:errorParsingDataForGeoJson"),
        type: "error",
      });
    }
    handleClose();
  }, [
    handleClose,
    selectedFarms,
    selectedMaps,
    territorialAnalysisResults,
    availableCategories,
    resultComments,
    downloadGeoJson,
    openSnackbar,
    t,
    i18n.language,
    fields,
  ]);

  // Arrow keys move the choice, and the focus with it (one Tab stop).
  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key as "ArrowDown"
    ];
    if (!step) return;
    event.preventDefault();
    const next = (options.indexOf(option) + step + options.length) % options.length;
    choose(options[next]);
    event.currentTarget.querySelectorAll<HTMLElement>("[data-format-card]")[next]?.focus();
  };

  const text = (key: string, options: Record<string, unknown> = {}) =>
    t(`reportGeneration:downloadFormatModal.${key}`, options);

  const description = (value: Option) =>
    value === "separated" && isLarge
      ? text("large", { amount: formatNumber(farmCount) })
      : text(`${value}.description`, value === "single" ? { id: selectedFarms[0].id, ...AS_TEXT } : {});

  return (
    <BaseModal
      isOpen={isOpen}
      handleClose={handleClose}
      onAfterClose={() => setIsGeoJson(false)}
      title={text("title")}
      icon={<DownloadRoundedIcon />}
      maxWidth="sm"
      actions={
        <>
          {shareStatus !== "off" && (
            <Button
              startIcon={<IosShareRoundedIcon />}
              onClick={share}
              disabled={shareStatus === "preparing" || isDownloading}
            >
              {text(shareStatus === "preparing" ? "preparing" : "share")}
            </Button>
          )}
          <Button
            variant="contained"
            onClick={() => (isGeoJson ? onDownloadGeoJson() : onDownloadPdf())}
            loading={isDownloading}
          >
            {text("download")}
          </Button>
        </>
      }
    >
      <Box
        role="radiogroup"
        aria-label={text("title")}
        onKeyDown={onKeyDown}
        sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
      >
        {options.map((value) => (
          <FormatCard
            key={value}
            title={text(`${value}.title`)}
            description={description(value)}
            checked={option === value}
            onSelect={() => choose(value)}
          />
        ))}
      </Box>
    </BaseModal>
  );
};
