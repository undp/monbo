import { Box, Chip, Tooltip, SxProps, Theme } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import PriorityHighRoundedIcon from "@mui/icons-material/PriorityHighRounded";
import { useTranslation } from "react-i18next";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { ResultClass } from "@/utils/layerResults";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import { formatNumber } from "@/utils/numbers";
import { localizedText } from "@/utils/localizedText";
import { AS_TEXT } from "@/utils/asText";

interface ResultCounterChipsProps {
  /** How many farms have each result in the layer; null when none has one. */
  counts: Record<ResultClass, number> | null;
  /** The layer's category: the names of its results. */
  category: LayerCategory | null;
  sx?: SxProps<Theme>;
}

const NO_DATA_COLORS = {
  backgroundColor: "result.unknownBackground",
  color: "result.unknown",
} as const;

const CLASS_ICONS = {
  ok: CheckRoundedIcon,
  flagged: PriorityHighRoundedIcon,
} as const;

/**
 * A layer's farms by result: green `ok` and red `flagged` always, so a missing
 * counter never reads as a missing figure, and a gray one for the farms with no
 * data or not assessable, so the three add up to the farms.
 */
export const ResultCounterChips: React.FC<ResultCounterChipsProps> = ({
  counts,
  category,
  sx,
}) => {
  const { t, i18n } = useTranslation();
  if (counts === null || !category)
    return (
      <Chip
        label={t("territorialAnalysis:noDataShortText")}
        sx={{ ...NO_DATA_COLORS, ...sx }}
        size="small"
      />
    );
  return (
    <Box
      sx={{
        display: "inline-flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "4px",
        ...sx,
      }}
    >
      {(["ok", "flagged"] as const).map((resultClass) => {
        const Icon = CLASS_ICONS[resultClass];
        const value = formatNumber(counts[resultClass], 0, i18n.language);
        return (
          <Tooltip
            key={resultClass}
            title={t("territorialAnalysis:results.countLabel", {
              label: localizedText(
                category.resultLabels[resultClass],
                i18n.language
              ),
              value,
              ...AS_TEXT,
            })}
            placement="right"
          >
            <Chip
              label={value}
              icon={<Icon aria-hidden />}
              sx={{
                ...FLOW_RESULT_PILL[resultClass],
                "& .MuiChip-icon": { color: "inherit", fontSize: 14 },
              }}
              size="small"
            />
          </Tooltip>
        );
      })}
      {counts.unknown > 0 && (
        <Chip
          label={t("territorialAnalysis:results.noDataCount", {
            value: formatNumber(counts.unknown, 0, i18n.language),
          })}
          sx={NO_DATA_COLORS}
          size="small"
        />
      )}
    </Box>
  );
};
