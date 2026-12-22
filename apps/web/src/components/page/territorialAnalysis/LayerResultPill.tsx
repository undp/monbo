import { Chip } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { useTranslation } from "react-i18next";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import {
  classifyResult,
  type ClassificationRule,
  type ResultScale,
} from "@/utils/layerResults";
import { layerResultText } from "@/utils/resultLabels";

interface LayerResultPillProps {
  value: number | null;
  category: LayerCategory | null;
  rule: ClassificationRule | null;
  /** The farm on the layer: a farm smaller than a pixel is not assessable. */
  scale: ResultScale | null;
  isPoint: boolean;
}

// A result pill: the class's color on its tint. Category labels can be long: the
// pill wraps them instead of widening its container.
const RESULT_CHIP_SX = {
  height: "auto",
  maxWidth: 220,
  borderRadius: "999px",
  textTransform: "none",
  fontSize: 14,
  fontWeight: 600,
  "& .MuiChip-label": {
    display: "inline-flex",
    alignItems: "center",
    gap: 0.5,
    whiteSpace: "normal",
    textAlign: "center",
    paddingY: 0.5,
    paddingX: 1.25,
  },
};

/** A farm's result for one layer, read with the layer's category and the farm's scale. */
export const LayerResultPill: React.FC<LayerResultPillProps> = ({
  value,
  category,
  rule,
  scale,
  isPoint,
}) => {
  const { t, i18n } = useTranslation();
  const resultClass = classifyResult(value, rule, scale);
  const text = layerResultText(value, category, t, i18n.language, scale, isPoint);
  return (
    <Chip
      label={
        resultClass === "ok" ? (
          <>
            <CheckRoundedIcon sx={{ fontSize: 16 }} aria-hidden />
            {text}
          </>
        ) : (
          text
        )
      }
      sx={{ minWidth: 55, ...RESULT_CHIP_SX, ...FLOW_RESULT_PILL[resultClass] }}
    />
  );
};
