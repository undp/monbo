"use client";

import React, { useId } from "react";
import { Box, alpha, useTheme } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { ResultChip } from "@/components/reusable/ResultChip";
import { Text } from "@/components/reusable/Text";
import { FONT_SIZE } from "@/config/typeScale";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { AS_TEXT } from "@/utils/asText";
import { layerResult } from "@/utils/layerCategories";
import { findingRatio } from "@/utils/layerResults";
import { formatThreshold } from "@/utils/numbers";
import { FARM, GRID, findingPixel, shareOnOnes } from "./pixelGridExample";

const CELL = 40;
const SIZE = GRID.length * CELL;
const HATCH_GAP = 7;
const ONE_OPACITY = 0.25;

const farmPoints = FARM.map(([x, y]) => `${x * CELL},${y * CELL}`).join(" ");

const LEGEND = ["one", "zero", "farm", "finding"] as const;

interface Props {
  category: LayerCategory;
}

/**
 * A fixed 6 x 6 raster of 0s and 1s with a farm over it: the part that counts as a
 * finding under the category's polarity is hatched, and its share and result chip
 * come from the same classification the analysis uses.
 */
export const PixelGridPreview: React.FC<Props> = ({ category }) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const id = useId();
  const patternId = `${id}-hatch`;
  const clipId = `${id}-farm`;
  const { polarity } = category;
  const hatch = theme.palette.error.main;
  const oneFill = category.color;

  const cells = GRID.flatMap((row, y) => row.map((cell, x) => ({ cell, x, y })));
  const findingCells = cells.filter(({ cell }) => cell === findingPixel(polarity));

  const result = layerResult(shareOnOnes(), category, t, i18n.language, null);
  // Two decimals: formatThreshold writes every digit of an exact share.
  const finding = formatThreshold(
    Math.round(10000 * findingRatio(shareOnOnes(), polarity)) / 100,
    i18n.language
  );

  return (
    <Box data-testid="pixel-grid-preview" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box
        component="svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={t(`admin:categories:form:preview:grid:label:${polarity}`)}
        sx={{ width: "100%", maxWidth: 260, height: "auto", display: "block" }}
      >
        <defs>
          <pattern
            id={patternId}
            width={HATCH_GAP}
            height={HATCH_GAP}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2={HATCH_GAP} stroke={hatch} strokeWidth="2" />
          </pattern>
          <clipPath id={clipId}>
            <polygon points={farmPoints} />
          </clipPath>
        </defs>
        {cells.map(({ cell, x, y }) => (
          <rect
            key={`${x}-${y}`}
            data-value={cell}
            x={x * CELL}
            y={y * CELL}
            width={CELL}
            height={CELL}
            fill={cell === 1 ? oneFill : FLOW_COLORS.white}
            fillOpacity={cell === 1 ? ONE_OPACITY : 1}
            stroke={FLOW_COLORS.line}
          />
        ))}
        <g clipPath={`url(#${clipId})`}>
          {findingCells.map(({ cell, x, y }) => (
            <rect
              key={`${x}-${y}`}
              data-finding
              data-value={cell}
              x={x * CELL}
              y={y * CELL}
              width={CELL}
              height={CELL}
              fill={`url(#${patternId})`}
            />
          ))}
        </g>
        <polygon
          points={farmPoints}
          fill="none"
          stroke={FLOW_COLORS.ink}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {cells.map(({ cell, x, y }) => (
          <text
            key={`t-${x}-${y}`}
            aria-hidden
            x={x * CELL + CELL - 4}
            y={y * CELL + 14}
            textAnchor="end"
            fontSize={FONT_SIZE.xs}
            fill={FLOW_COLORS.muted}
          >
            {cell}
          </text>
        ))}
      </Box>
      <Box
        component="ul"
        sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, margin: 0, padding: 0, listStyle: "none" }}
      >
        {LEGEND.map((item) => (
          <Box
            key={item}
            component="li"
            sx={{ display: "flex", alignItems: "center", gap: 0.75 }}
          >
            <Box
              aria-hidden
              data-legend={item}
              sx={{
                width: 14,
                height: 14,
                flexShrink: 0,
                boxSizing: "border-box",
                border: `${item === "farm" ? 2 : 1}px solid ${
                  item === "farm" ? FLOW_COLORS.ink : item === "finding" ? hatch : FLOW_COLORS.line
                }`,
                backgroundColor:
                  item === "one" ? alpha(oneFill, ONE_OPACITY) : FLOW_COLORS.white,
                ...(item === "finding" && {
                  backgroundImage: `repeating-linear-gradient(-45deg, ${hatch} 0 2px, transparent 2px 5px)`,
                }),
              }}
            />
            <Text variant="caption" color="secondary">
              {t(`admin:categories:form:preview:grid:legend:${item}`)}
            </Text>
          </Box>
        ))}
      </Box>
      <Text variant="body2" color="secondary">
        {t(`admin:categories:form:preview:grid:caption:${polarity}`, { finding, ...AS_TEXT })}
      </Text>
      {result.resultClass === "flagged" ? (
        <Box>
          <ResultChip kind="flagged">{`${result.findingText} · ${result.label}`}</ResultChip>
        </Box>
      ) : (
        <Box>
          <ResultChip kind="ok">
            <CheckIcon aria-hidden sx={{ fontSize: FONT_SIZE.sm }} />
            {result.label}
          </ResultChip>
        </Box>
      )}
    </Box>
  );
};
