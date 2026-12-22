import { Box, ButtonBase } from "@mui/material";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { ResultClass } from "@/utils/layerResults";
import { localizedText } from "@/utils/localizedText";

export interface LayerResultGroup {
  id: ResultClass;
  label: string;
  count: number;
}

/** The chips' colors: a result class's pill, or the blue of the "all" chip. */
const CHIP_COLORS = {
  ...FLOW_RESULT_PILL,
  all: { color: FLOW_COLORS.blue, backgroundColor: FLOW_COLORS.blue50 },
} as const;

/**
 * The result groups of a layer, named with its category's labels. "No data" only
 * shows when it has farms.
 */
export const layerResultGroups = (
  category: LayerCategory | null,
  farmsByResult: Record<ResultClass, unknown[]>,
  t: TFunction,
  language: string
): LayerResultGroup[] =>
  [
    {
      id: "flagged" as const,
      label: category
        ? localizedText(category.resultLabels.flagged, language)
        : t("territorialAnalysis:results.flagged"),
    },
    {
      id: "ok" as const,
      label: category
        ? localizedText(category.resultLabels.ok, language)
        : t("territorialAnalysis:results.ok"),
    },
    { id: "unknown" as const, label: t("territorialAnalysis:noDataShortText") },
  ]
    .map(({ id, label }) => ({ id, label, count: farmsByResult[id].length }))
    .filter(({ id, count }) => id !== "unknown" || count > 0);

interface LayerResultChipsProps {
  groups: LayerResultGroup[];
  value: ResultClass | "all";
  onChange: (next: ResultClass | "all") => void;
  /** A first chip that lists every farm. */
  all?: { label: string; count: number };
}

/** Filters of a list by a layer's result: each chip shows its label and its farms. */
export const LayerResultChips: React.FC<LayerResultChipsProps> = ({
  groups,
  value,
  onChange,
  all,
}) => {
  const { t } = useTranslation();
  const chips: { id: ResultClass | "all"; label: string; count: number }[] = [
    ...(all ? [{ id: "all" as const, ...all }] : []),
    ...groups,
  ];
  return (
    <Box
      role="group"
      aria-label={t("territorialAnalysis:mapFilters")}
      sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}
    >
      {chips.map(({ id, label, count }) => {
        const selected = value === id;
        return (
          <ButtonBase
            key={id}
            aria-pressed={selected}
            aria-label={`${label} (${count})`}
            onClick={() => onChange(id)}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              padding: "5px 10px",
              borderRadius: "999px",
              fontFamily: "inherit",
              fontSize: 14,
              fontWeight: selected ? 600 : 500,
              textAlign: "left",
              border: "1px solid",
              borderColor: selected ? CHIP_COLORS[id].color : FLOW_COLORS.line,
              color: selected ? CHIP_COLORS[id].color : FLOW_COLORS.ink2,
              backgroundColor: selected
                ? CHIP_COLORS[id].backgroundColor
                : FLOW_COLORS.white,
            }}
          >
            {label}
            <Box component="b" sx={{ fontWeight: 700 }}>
              {count}
            </Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
};
