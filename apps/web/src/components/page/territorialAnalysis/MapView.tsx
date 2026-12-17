"use client";

import { SearchBar } from "@/components/reusable/inputs/SearchBar";
import { Box, ButtonBase, IconButton, Slider } from "@mui/material";
import { Suspense, useCallback, useId, useMemo, useState } from "react";
import { FarmsList } from "@/components/page/territorialAnalysis/FarmsList";
import { FarmDetails } from "@/components/page/territorialAnalysis/FarmDetails";
import { LAYER_TILE_OPACITY } from "@/components/page/territorialAnalysis/LayerTilesOverlay";
import { SelectedPolygonsMap } from "@/components/page/territorialAnalysis/SelectedPolygonsMap";
import { useTranslation } from "react-i18next";
import { coveragePeriod, coveragePeriodText } from "@/utils/layerCatalog";
import { useSelectedMap } from "@/hooks/useSelectedMapName";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { useSearchParams } from "next/navigation";
import { groupFarmsByResult, type ResultClass } from "@/utils/layerResults";
import { useLayerReading } from "@/hooks/useLayerRules";
import { localizedText } from "@/utils/localizedText";
import { categoryTints } from "@/utils/categoryColors";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import { FONT_SIZE } from "@/config/typeScale";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";

/**
 * The results on the map, for the layer chosen in the section's header: at the
 * left the farms, filtered by their result for that layer (with findings, without,
 * no data) or by the search; at the right the map, with the layer's legend over
 * it. Choosing a farm shows it alone on the map, with its detail in the panel.
 */
export const MapView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [selectedPolygonIdAtList, setSelectedPolygonIdAtList] =
    useState<string>("all");
  const [selectedPolygonIdAtMap, setSelectedPolygonIdAtMap] = useState<
    string | null
  >(null);
  const [group, setGroup] = useState<ResultClass>("flagged");
  const [opacity, setOpacity] = useState(LAYER_TILE_OPACITY);
  const opacityLabelId = useId();
  const [legendOpen, setLegendOpen] = useState(true);
  const legendBodyId = useId();

  const {
    id: selectedMapId,
    name: selectedMapName,
    baseline,
    comparedAgainst,
    periodStart,
    periodEnd,
  } = useSelectedMap();
  const { category, rule, layer } = useLayerReading(selectedMapId);

  const { farmsData, territorialAnalysisResults } =
    useVisibleDataForAnalysisPage();

  const searchParams = useSearchParams();
  const searchValue = searchParams.get("search");

  // A farm without a result for this layer (or with a null one, or a layer whose
  // category is missing) is "no data", never ok.
  const farmsByResult = useMemo(() => {
    const mapResults = territorialAnalysisResults?.find(
      (result) => result.mapId === selectedMapId
    );
    return groupFarmsByResult(farmsData, mapResults, rule, layer);
  }, [farmsData, territorialAnalysisResults, selectedMapId, rule, layer]);

  // The groups are named with the layer's category labels. "No data" only shows
  // when it has farms; a layer without them falls back to the first group.
  const groups = useMemo(
    () =>
      [
        {
          id: "flagged" as const,
          label: category
            ? localizedText(category.resultLabels.flagged, i18n.language)
            : t("territorialAnalysis:results.flagged"),
        },
        {
          id: "ok" as const,
          label: category
            ? localizedText(category.resultLabels.ok, i18n.language)
            : t("territorialAnalysis:results.ok"),
        },
        { id: "unknown" as const, label: t("territorialAnalysis:noDataShortText") },
      ].filter(({ id }) => id !== "unknown" || farmsByResult.unknown.length > 0),
    [category, i18n.language, t, farmsByResult.unknown.length]
  );
  const shownGroup = groups.some(({ id }) => id === group) ? group : "flagged";

  const shownLabel = groups.find(({ id }) => id === shownGroup)?.label ?? "";
  const selectedFarm =
    farmsData?.find(({ id }) => id === selectedPolygonIdAtMap) ?? null;

  const onPolygonListClick = useCallback((id: string) => {
    setSelectedPolygonIdAtList(id);
    // The farm chosen in the list is the one shown on the map
    setSelectedPolygonIdAtMap(id === "all" ? null : id);
  }, []);

  const closeDetail = useCallback(() => onPolygonListClick("all"), [onPolygonListClick]);

  const onGroupChange = useCallback((next: ResultClass) => {
    setGroup(next);
    setSelectedPolygonIdAtList("all");
    setSelectedPolygonIdAtMap(null);
  }, []);

  const categoryName = category
    ? localizedText(category.name, i18n.language)
    : t("territorialAnalysis:categories.uncategorized");

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        height: "100%",
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          flex: { xs: "0 0 auto", md: "0 0 320px" },
          maxHeight: { xs: 320, md: "none" },
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          borderRight: { md: `1px solid ${FLOW_COLORS.line}` },
          borderBottom: { xs: `1px solid ${FLOW_COLORS.line}`, md: "none" },
          backgroundColor: FLOW_COLORS.white,
        }}
      >
        <Box sx={{ padding: "14px 14px 10px" }}>
          <Suspense>
            <SearchBar
              placeholder={t("territorialAnalysis:searchPlaceholder")}
              style={{ width: "100%" }}
            />
          </Suspense>
          {!searchValue && (
            // Filters of the list below: each one shows its farms
            <Box
              role="group"
              aria-label={t("territorialAnalysis:mapFilters")}
              sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, marginTop: 1.25 }}
            >
              {groups.map(({ id, label }) => {
                const selected = shownGroup === id;
                const count = farmsByResult[id].length;
                return (
                  <ButtonBase
                    key={id}
                    aria-pressed={selected}
                    aria-label={`${label} (${count})`}
                    onClick={() => onGroupChange(id)}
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
                      borderColor: selected
                        ? FLOW_RESULT_PILL[id].color
                        : FLOW_COLORS.line,
                      color: selected ? FLOW_RESULT_PILL[id].color : FLOW_COLORS.ink2,
                      backgroundColor: selected
                        ? FLOW_RESULT_PILL[id].backgroundColor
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
          )}
        </Box>
        {selectedFarm && <FarmDetails farm={selectedFarm} onClose={closeDetail} />}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            borderTop: `1px solid ${FLOW_COLORS.line}`,
          }}
        >
          <FarmsList
            farmsData={searchValue ? farmsData : farmsByResult[shownGroup]}
            allLabel={shownLabel}
            selectedValue={selectedPolygonIdAtList}
            onChange={onPolygonListClick}
          />
        </Box>
      </Box>

      <Box
        sx={{
          flex: { xs: "none", md: 1 },
          minWidth: 0,
          height: { xs: 360, md: "auto" },
          minHeight: { md: 0 },
          position: "relative",
        }}
      >
        <SelectedPolygonsMap
          farmsData={farmsData}
          allPolygonsSelected={selectedPolygonIdAtList === "all"}
          selectedPolygonIdAtMap={selectedPolygonIdAtMap}
          setSelectedPolygonIdAtMap={setSelectedPolygonIdAtMap}
          layerOpacity={opacity}
          onBackgroundClick={closeDetail}
        />
        {/* The layer's legend, over the map's free corner */}
        <Box
          aria-label={t("territorialAnalysis:mapLegend")}
          role="note"
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            maxWidth: "min(320px, calc(100% - 24px))",
            padding: "10px 14px",
            borderRadius: "12px",
            backgroundColor: "rgba(255, 255, 255, 0.95)",
            boxShadow: "0 4px 16px rgba(11, 37, 69, 0.18)",
            fontSize: FONT_SIZE.sm,
            color: FLOW_COLORS.ink2,
            pointerEvents: "auto",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
            <Box sx={{ fontWeight: 600, fontSize: FONT_SIZE.sm, color: FLOW_COLORS.ink }}>
              {selectedMapName}
            </Box>
            <IconButton
              size="small"
              aria-label={t(
                legendOpen
                  ? "territorialAnalysis:mapLegendHide"
                  : "territorialAnalysis:mapLegendShow"
              )}
              aria-expanded={legendOpen}
              aria-controls={legendBodyId}
              onClick={() => setLegendOpen((open) => !open)}
            >
              {legendOpen ? (
                <ExpandLessIcon fontSize="small" />
              ) : (
                <ExpandMoreIcon fontSize="small" />
              )}
            </IconButton>
          </Box>
          <Box id={legendBodyId}>
            {legendOpen && (
              <>
                {baseline !== null && comparedAgainst !== null && (
                  <Box>
                    {coveragePeriodText(
                      coveragePeriod({
                        periodStart,
                        periodEnd,
                        baseline,
                        comparedAgainst,
                      }),
                      t,
                      "labelled"
                    )}
                  </Box>
                )}
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, marginTop: 0.75 }}>
                  <Box
                    aria-hidden
                    sx={{
                      width: 12,
                      height: 12,
                      flex: "none",
                      borderRadius: "3px",
                      backgroundColor:
                        category?.polarity === "required"
                          ? "result.layerTileAllowed"
                          : "result.layerTile",
                    }}
                  />
                  <Box
                    component="span"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      fontWeight: 600,
                      color: categoryTints(category?.color).color,
                    }}
                  >
                    <LayerCategoryIcon icon={category?.icon} sx={{ fontSize: 16 }} />
                    {categoryName}
                  </Box>
                </Box>
                <Box sx={{ marginTop: 1, fontSize: FONT_SIZE.xs, color: FLOW_COLORS.muted }}>
                  <span id={opacityLabelId}>{t("territorialAnalysis:layerOpacity")}</span>
                  {`: ${Math.round(opacity * 100)}%`}
                </Box>
                <Slider
                  size="small"
                  min={0}
                  max={1}
                  step={0.1}
                  value={opacity}
                  onChange={(_, value) => setOpacity(value as number)}
                  aria-labelledby={opacityLabelId}
                  getAriaValueText={(value) => `${Math.round(value * 100)}%`}
                  sx={{ marginTop: 0 }}
                />
                <Box sx={{ marginTop: 0.75, fontSize: FONT_SIZE.xs, color: FLOW_COLORS.muted }}>
                  {t("territorialAnalysis:satelliteImageryDisclaimer")}
                </Box>
              </>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};
