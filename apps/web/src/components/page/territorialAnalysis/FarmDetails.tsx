"use client";

import { Box, IconButton, Link } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FONT_SIZE } from "@/config/typeScale";
import { useLayerReading } from "@/hooks/useLayerRules";
import { useSelectedMap } from "@/hooks/useSelectedMapName";
import { useUploadFields } from "@/hooks/useUploadFields";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { FarmData } from "@/interfaces/Farm";
import { configurableFieldRows } from "@/utils/farmFieldRows";
import type { FieldValue } from "@/utils/fieldValues";
import { resultScale } from "@/utils/layerResults";
import { formatArea } from "@/utils/polygons";
import { layerResultText } from "@/utils/resultLabels";
import { getResultChipColor } from "@/utils/styling";

interface FarmDetailsProps {
  farm: FarmData;
  onClose: () => void;
}

interface DetailRow {
  key: string;
  label: string;
  values: FieldValue[];
  color?: string;
  bold?: boolean;
}

const textValue = (text: string): FieldValue[] => [{ text, href: null }];

/**
 * The farm chosen on the map: who it belongs to, its configurable fields and its
 * result for the selected layer.
 */
export const FarmDetails: React.FC<FarmDetailsProps> = ({ farm, onClose }) => {
  const { t, i18n } = useTranslation();
  const { territorialAnalysisResults } = useVisibleDataForAnalysisPage();
  const { id: selectedMapId, alias: selectedMapAlias } = useSelectedMap();
  const { category, rule, layer } = useLayerReading(selectedMapId);
  const { fields } = useUploadFields();
  const scale = layer ? resultScale(farm, layer) : null;
  const isPoint = farm.polygon.type === "point";

  const layerValue =
    territorialAnalysisResults
      ?.find((result) => result.mapId === selectedMapId)
      ?.farmResults.find((result) => result.farmId === farm.id)?.value ?? null;

  const fieldRows: DetailRow[] = configurableFieldRows(
    farm,
    fields ?? [],
    i18n.language,
    (number) => t("territorialAnalysis:farmDetails.document", { number })
  ).map(({ id, label, values }) => ({ key: `field:${id}`, label: `${label}:`, values }));

  const rows: DetailRow[] = [
    {
      key: "producer",
      label: `${t("common:tableColumns:producer")}:`,
      values: textValue(farm.producer),
    },
    { key: "id", label: `${t("common:polygon")}:`, values: textValue(farm.id) },
    {
      key: "area",
      label: `${t("common:surface")}:`,
      values: textValue(formatArea(farm.polygon.area, i18n.language)),
    },
    ...(farm.cropType?.trim()
      ? [
          {
            key: "cropType",
            label: `${t("common:tableColumns:cropType")}:`,
            values: textValue(farm.cropType),
          },
        ]
      : []),
    ...fieldRows,
    {
      key: "result",
      label: `${t("territorialAnalysis:results.layerResult")} (${selectedMapAlias}):`,
      values: textValue(
        layerResultText(layerValue, category, t, i18n.language, scale, isPoint)
      ),
      color: getResultChipColor(layerValue, rule, scale),
      bold: true,
    },
  ];

  return (
    <Box
      component="section"
      aria-label={t("territorialAnalysis:farmDetails.title")}
      sx={{
        // Shares the sidebar with the farm list: it scrolls rather than push the
        // layer result, or the list, out of view.
        flex: "0 1 auto",
        minHeight: 0,
        maxHeight: "60%",
        overflowY: "auto",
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
      {rows.map(({ key, label, values, color, bold }) => (
        <Box
          key={key}
          sx={{ display: "flex", justifyContent: "space-between", gap: 1, marginTop: 0.5 }}
        >
          <Box component="span">{label}</Box>
          <Box
            component="span"
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              textAlign: "right",
              overflowWrap: "anywhere",
              fontWeight: bold ? 700 : 400,
              color,
            }}
          >
            {values.map(({ text, href }, index) =>
              href ? (
                <Link key={index} href={href} target="_blank" rel="noopener noreferrer">
                  {text}
                </Link>
              ) : (
                <span key={index}>{text}</span>
              )
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
};
