import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { ResultCounterChips } from "@/components/page/territorialAnalysis/ResultCounterChips";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import { useResultCountsByMap } from "@/hooks/useResultCountsByMap";
import type { MapData } from "@/interfaces/LayerAnalysis";
import { categoryTints } from "@/utils/categoryColors";
import { layerLabel } from "@/utils/layerLabel";
import type { LayerGroup } from "@/utils/layerResults";
import { localizedText } from "@/utils/localizedText";

/** The "Total" of the results table on a phone: each layer with its counts, by category. */
export const LayerResultsSummary: React.FC<{ groups: LayerGroup<MapData>[] }> = ({
  groups,
}) => {
  const { t, i18n } = useTranslation();
  const countsByMap = useResultCountsByMap();
  return (
    <Box
      sx={{
        border: `1px solid ${FLOW_COLORS.line}`,
        borderRadius: "12px",
        backgroundColor: FLOW_COLORS.white,
        padding: 2,
        marginBottom: 1.5,
        display: "flex",
        flexDirection: "column",
        gap: 1,
      }}
    >
      <Box sx={{ fontSize: 14, fontWeight: 700, color: FLOW_COLORS.ink }}>
        {t("territorialAnalysis:results.total")}
      </Box>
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
            const current = countsByMap.find(({ mapId }) => mapId === layer.id);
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
                <ResultCounterChips
                  counts={current?.counts ?? null}
                  category={current?.category ?? null}
                />
              </Box>
            );
          })}
        </Box>
      ))}
    </Box>
  );
};
