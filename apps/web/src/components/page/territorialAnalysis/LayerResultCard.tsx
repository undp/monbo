import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FlowResultCard } from "@/components/page/flow/FlowResultCard";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { LayerResultPill } from "@/components/page/territorialAnalysis/LayerResultPill";
import { ResultCommentCardSection } from "@/components/page/territorialAnalysis/ResultCommentCardSection";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import type { LayerReading } from "@/hooks/useLayerRules";
import type { FarmData } from "@/interfaces/Farm";
import type { MapData } from "@/interfaces/LayerAnalysis";
import { categoryTints } from "@/utils/categoryColors";
import { layerLabel } from "@/utils/layerLabel";
import { resultScale, type LayerGroup } from "@/utils/layerResults";
import { localizedText } from "@/utils/localizedText";

interface LayerResultCardProps {
  farm: FarmData;
  groups: LayerGroup<MapData>[];
  readLayer: (layerId: number) => LayerReading;
  valueOf: (farm: FarmData, layerId: number) => number | null;
  comment: string | undefined;
  onEditComment: () => void;
}

/**
 * A farm's results on a phone: its ID and producer, each category with its layers
 * and each layer's result, and its justification. No result for the farm as a whole.
 */
export const LayerResultCard: React.FC<LayerResultCardProps> = ({
  farm,
  groups,
  readLayer,
  valueOf,
  comment,
  onEditComment,
}) => {
  const { t, i18n } = useTranslation();
  return (
    <FlowResultCard title={farm.id} subtitle={farm.producer}>
      {groups.map(({ category, layers }) => (
        <Box
          key={category?.id ?? "uncategorized"}
          sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}
        >
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              fontSize: 14,
              fontWeight: 700,
              color: categoryTints(category?.color).color,
            }}
          >
            <LayerCategoryIcon icon={category?.icon} sx={{ fontSize: 20 }} />
            {category
              ? localizedText(category.name, i18n.language)
              : t("territorialAnalysis:categories.uncategorized")}
          </Box>
          {layers.map((layer) => {
            const reading = readLayer(layer.id);
            return (
              <Box
                key={layer.id}
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  fontSize: 14,
                  color: FLOW_COLORS.ink,
                }}
              >
                <span>{layerLabel(layer, "short")}</span>
                <LayerResultPill
                  value={valueOf(farm, layer.id)}
                  category={reading.category}
                  rule={reading.rule}
                  scale={resultScale(farm, layer)}
                  isPoint={farm.polygon.type === "point"}
                />
              </Box>
            );
          })}
        </Box>
      ))}
      <ResultCommentCardSection farmId={farm.id} comment={comment} onEdit={onEditComment} />
    </FlowResultCard>
  );
};
