"use client";

import { Box, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FONT_SIZE } from "@/config/typeScale";
import { useLayerReading } from "@/hooks/useLayerRules";
import { useSelectedMap } from "@/hooks/useSelectedMapName";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { FarmData } from "@/interfaces/Farm";
import { resultScale } from "@/utils/layerResults";
import { formatArea } from "@/utils/polygons";
import { layerResultText } from "@/utils/resultLabels";
import { getResultChipColor } from "@/utils/styling";

interface FarmDetailsProps {
  farm: FarmData;
  onClose: () => void;
}

/** The farm chosen on the map: who it belongs to and its result for the selected layer. */
export const FarmDetails: React.FC<FarmDetailsProps> = ({ farm, onClose }) => {
  const { t, i18n } = useTranslation();
  const { territorialAnalysisResults } = useVisibleDataForAnalysisPage();
  const { id: selectedMapId, alias: selectedMapAlias } = useSelectedMap();
  const { category, rule, layer } = useLayerReading(selectedMapId);
  const scale = layer ? resultScale(farm, layer) : null;

  const layerValue =
    territorialAnalysisResults
      ?.find((result) => result.mapId === selectedMapId)
      ?.farmResults.find((result) => result.farmId === farm.id)?.value ?? null;

  const rows: { label: string; value: string; color?: string; bold?: boolean }[] = [
    { label: `${t("common:tableColumns:producer")}:`, value: farm.producer },
    { label: `${t("common:polygon")}:`, value: farm.id },
    {
      label: `${t("common:surface")}:`,
      value: formatArea(farm.polygon.area, i18n.language),
    },
    { label: `${t("common:tableColumns:cropType")}:`, value: farm.cropType },
    {
      label: `${t("territorialAnalysis:results.layerResult")} (${selectedMapAlias}):`,
      value: layerResultText(layerValue, category, t, i18n.language, scale),
      color: getResultChipColor(layerValue, rule, scale),
      bold: true,
    },
  ];

  return (
    <Box
      component="section"
      aria-label={t("territorialAnalysis:farmDetails.title")}
      sx={{
        padding: "10px 14px",
        borderTop: `1px solid ${FLOW_COLORS.line}`,
        fontSize: FONT_SIZE.sm,
        color: FLOW_COLORS.ink2,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box sx={{ fontWeight: 600, color: FLOW_COLORS.ink }}>
          {t("territorialAnalysis:farmDetails.title")}
        </Box>
        <IconButton
          size="small"
          aria-label={t("territorialAnalysis:farmDetails.close")}
          onClick={onClose}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      {rows.map(({ label, value, color, bold }) => (
        <Box
          key={label}
          sx={{ display: "flex", justifyContent: "space-between", gap: 1, marginTop: 0.5 }}
        >
          <Box component="span">{label}</Box>
          <Box
            component="span"
            sx={{ textAlign: "right", fontWeight: bold ? 700 : 400, color }}
          >
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  );
};
