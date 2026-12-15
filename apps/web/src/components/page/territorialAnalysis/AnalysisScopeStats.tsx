import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import PentagonOutlinedIcon from "@mui/icons-material/PentagonOutlined";
import { SummaryStat } from "@/components/page/flow/SummaryStat";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";

type AnalysisScopeStatsProps = {
  polygons: number;
  layers: number;
  categories: number;
};

/** The scope of an analysis in a step footer: polygons, and layers by category. */
export function AnalysisScopeStats({
  polygons,
  layers,
  categories,
}: AnalysisScopeStatsProps) {
  const { t } = useTranslation();

  return (
    <>
      <SummaryStat
        icon={<PentagonOutlinedIcon fontSize="small" />}
        count={polygons}
        label={t("territorialAnalysis:uploadDataPage:polygonsLabel", {
          count: polygons,
        })}
      />
      <SummaryStat
        icon={<LayersOutlinedIcon fontSize="small" />}
        count={layers}
        label={
          <span>
            {t("territorialAnalysis:uploadDataPage:layersInLabel", {
              count: layers,
            })}{" "}
            <Box component="b" sx={{ color: FLOW_COLORS.ink, fontSize: 16 }}>
              {categories}
            </Box>{" "}
            {t("territorialAnalysis:uploadDataPage:categoriesLabel", {
              count: categories,
            })}
          </span>
        }
      />
    </>
  );
}
