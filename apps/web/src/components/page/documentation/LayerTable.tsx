import { Box, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { MapData } from "@/interfaces/LayerAnalysis";
import { coveragePeriod, coveragePeriodText } from "@/utils/layerCatalog";
import { layerLabel, resolutionText } from "@/utils/layerLabel";
import { LayerCell, type LayerCellText } from "./LayerCell";
import { TABLE_HEADER_BACKGROUND } from "./methodologyStyles";

const COLUMNS = ["name", "coverage", "source", "period", "resolution", "updateFrequency"] as const;

// Below this width the six columns don't fit beside the side index without
// scrolling: from 900 px the index takes 254 px, and the widest table needs about
// 1060 px of window. So each layer becomes a card below it.
const TABLE_MIN_WIDTH = 1100;
const TABLE_MEDIA = `@media (min-width: ${TABLE_MIN_WIDTH}px)`;
const CARDS_MEDIA = `@media (max-width: ${TABLE_MIN_WIDTH - 0.05}px)`;

/**
 * A category's layers: a table from 1100 px; below, the same rows as cards, each
 * cell with its column's name (one DOM for both, so nothing is read twice).
 */
export const LayerTable: React.FC<{ layers: MapData[] }> = ({ layers }) => {
  const { t, i18n } = useTranslation();
  const colors = useTheme().palette.landing;
  // Each cell: its value and, below it in smaller type, a detail.
  const cell = (map: MapData, column: (typeof COLUMNS)[number]): LayerCellText => {
    switch (column) {
      case "name":
        return { main: map.name ?? null, detail: map.alias ? layerLabel(map, "short") : null, strong: true, nowrapDetail: true };
      case "period": {
        const period = coveragePeriod(map);
        const main = coveragePeriodText(period, t, "cell");
        const isYears = period.kind === "range" || period.kind === "from" || period.kind === "until";
        return { main, nowrap: isYears };
      }
      case "resolution":
        return { main: resolutionText(map.pixelSize, i18n.language) };
      default:
        return { main: map[column] ?? null };
    }
  };

  return (
    <Box
      sx={{
        mt: 1.5,
        [TABLE_MEDIA]: { border: `1px solid ${colors.line}`, overflowX: "auto" },
        borderRadius: "12px",
      }}
    >
      <Box
        component="table"
        sx={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 14,
          color: colors.ink,
          "& th": {
            textAlign: "left",
            font: "700 12px/1.2 var(--font-roboto), sans-serif",
            letterSpacing: ".12em",
            textTransform: "uppercase",
            color: colors.muted,
            px: 1.5,
            py: 1.25,
            backgroundColor: TABLE_HEADER_BACKGROUND,
            borderBottom: `1px solid ${colors.line}`,
          },
          "& td": {
            px: 1.5,
            py: 1.25,
            verticalAlign: "top",
            borderBottom: `1px solid ${colors.line}`,
            overflowWrap: "break-word",
          },
          "& tbody tr:last-of-type td": { borderBottom: 0 },
          // Phones: each row is a card, each cell "Column: value".
          [CARDS_MEDIA]: {
            "& thead": { display: "none" },
            "& tbody, & tr, & td": { display: "block" },
            "& tr": {
              border: `1px solid ${colors.line}`,
              borderRadius: "12px",
              mb: 1.5,
              py: 0.5,
            },
            "& td, & tbody tr:last-of-type td": {
              display: "grid",
              gridTemplateColumns: "minmax(96px, 35%) 1fr",
              gap: 1.5,
              borderBottom: 0,
              py: 0.75,
            },
            "& td::before": {
              content: "attr(data-label)",
              font: "700 12px/1.6 var(--font-roboto), sans-serif",
              letterSpacing: ".08em",
              textTransform: "uppercase",
              color: colors.muted,
            },
          },
        }}
      >
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col">
                {t(`methodology:layer:${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {layers.map((map) => (
            <tr key={map.id}>
              {COLUMNS.map((column) => (
                <td key={column} data-label={t(`methodology:layer:${column}`)}>
                  <LayerCell {...cell(map, column)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
};
