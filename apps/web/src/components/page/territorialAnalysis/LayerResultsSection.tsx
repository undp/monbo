"use client";

import { Suspense } from "react";
import { Box } from "@mui/material";
import GridViewOutlinedIcon from "@mui/icons-material/GridViewOutlined";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import TableRowsOutlinedIcon from "@mui/icons-material/TableRowsOutlined";
import { useTranslation } from "react-i18next";
import { FlowSection } from "@/components/page/flow/FlowSection";
import { RESULTS_SECTION_HEIGHT } from "@/components/page/flow/flowLayoutSizes";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_TABLE_FRAME } from "@/components/page/flow/flowTable";
import { SearchBar } from "@/components/reusable/inputs/SearchBar";
import { SearchParamButton } from "@/components/reusable/SearchParamButton";
import { LayerResultsTable } from "./LayerResultsTable";
import { MapView } from "./MapView";
import { ResultsMapSelector } from "./ResultsMapSelector";

const VIEW_LINK_SX = {
  textTransform: "none",
  fontSize: 14,
  fontWeight: 500,
  color: FLOW_COLORS.blue,
  whiteSpace: "nowrap",
} as const;

/**
 * Stage 2's results by polygon and layer, as a table or on the map (`?view=`).
 * The section's header holds the search (or, on the map, the layer to show) and
 * the switch between both views.
 */
export const LayerResultsSection: React.FC<{ view: "table" | "map" }> = ({ view }) => {
  const { t } = useTranslation();
  const onMap = view === "map";

  // The switch comes first in the DOM, so a phone reads it before the control; from
  // `sm` up `row-reverse` keeps the control at its left.
  const actions = (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        flexDirection: { xs: "column", sm: "row-reverse" },
        alignItems: { xs: "stretch", sm: "center" },
        justifyContent: "flex-start",
        gap: 1.5,
      }}
    >
      <SearchParamButton
        searchParamKey="view"
        searchParamValue={onMap ? "table" : "map"}
        startIcon={onMap ? <TableRowsOutlinedIcon /> : <MapOutlinedIcon />}
        sx={{ ...VIEW_LINK_SX, alignSelf: { xs: "flex-end", sm: "auto" } }}
      >
        {t(onMap ? "territorialAnalysis:results.seeTable" : "territorialAnalysis:results.seeOnMap")}
      </SearchParamButton>
      {onMap ? (
        <ResultsMapSelector />
      ) : (
        <Suspense>
          <SearchBar
            placeholder={t("territorialAnalysis:searchPlaceholder")}
            style={{ minWidth: { xs: "100%", sm: 280 } }}
          />
        </Suspense>
      )}
    </Box>
  );

  return (
    <FlowSection
      title={t("territorialAnalysis:results.byPolygonTitle")}
      subtitle={t("territorialAnalysis:results.byPolygonSubtitle")}
      icon={<GridViewOutlinedIcon />}
      action={actions}
      actionSx={{ width: { xs: "100%", sm: "auto" } }}
    >
      {onMap ? (
        <Box
          sx={{
            ...FLOW_TABLE_FRAME,
            overflow: "hidden",
            // On a phone the list goes above the map, each with its own height
            height: { xs: "auto", md: RESULTS_SECTION_HEIGHT },
          }}
        >
          <MapView />
        </Box>
      ) : (
        <LayerResultsTable />
      )}
    </FlowSection>
  );
};
