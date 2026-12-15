"use client";

import { forwardRef, useMemo } from "react";
import { Box, Button, Checkbox, Tooltip } from "@mui/material";
import { useTranslation } from "react-i18next";
import { coveragePeriod, coveragePeriodText } from "@/utils/layerCatalog";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { groupLayersByCategory } from "@/utils/layerResults";
import { layerLabel, layerResolution, shortResolution } from "@/utils/layerLabel";
import { useIsClamped } from "@/hooks/useIsClamped";
import { localizedText } from "@/utils/localizedText";
import { categoryTints } from "@/utils/categoryColors";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import { FOCUS_RING } from "@/config/focusRing";
import { FONT_SIZE } from "@/config/typeScale";
import { FLOW_COLORS, HEADING_FONT } from "@/components/page/flow/flowStyles";

interface Props {
  /** The country's layers. */
  layers: MapData[];
  /** The country's categories, in the order to show them. */
  categories: LayerCategory[];
  selectedIds: Set<number>;
  onChange: (layers: MapData[], checked: boolean) => void;
  /** The layer cards' columns on a wide screen: 1 in a narrow sidebar. */
  columns?: 1 | 3;
}

/** The icon and description keep at least this width beside the count and the button. */
const HEADER_TEXT_MIN_WIDTH = 240;

const Tag = forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ children, ...props }, ref) => (
    <Box
      component="span"
      ref={ref}
      {...props}
      sx={{
        fontSize: FONT_SIZE.xs,
        fontWeight: 700,
        lineHeight: 1,
        padding: "3px 6px",
        borderRadius: 1,
        backgroundColor: FLOW_COLORS.blue25,
        border: `1px solid ${FLOW_COLORS.line}`,
        color: FLOW_COLORS.muted,
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </Box>
  )
);
Tag.displayName = "Tag";

const ResolutionTag: React.FC<{ text: string }> = ({ text }) => {
  const short = shortResolution(text);
  const tag = <Tag>{short}</Tag>;
  return short === text ? tag : <Tooltip title={text}>{tag}</Tooltip>;
};

const ClampedSource: React.FC<{ text: string }> = ({ text }) => {
  const { ref, clamped } = useIsClamped<HTMLSpanElement>(text);
  const source = (
    <Box
      component="span"
      ref={ref}
      tabIndex={clamped ? 0 : undefined}
      sx={{
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        fontSize: 14,
        color: FLOW_COLORS.muted,
        marginTop: 0.25,
      }}
    >
      {text}
    </Box>
  );
  return clamped ? <Tooltip title={text}>{source}</Tooltip> : source;
};

/**
 * The country's layers grouped by category: a card per category (icon, color,
 * name, description, how many of its layers are ticked) with a checkbox per layer.
 * Layers whose category isn't listed are not offered: they have no rule.
 */
export const LayerCategoryPicker: React.FC<Props> = ({
  layers,
  categories,
  selectedIds,
  onChange,
  columns = 3,
}) => {
  const { t, i18n } = useTranslation();
  const groups = useMemo(
    () =>
      groupLayersByCategory(layers, categories).filter(
        (group): group is { category: LayerCategory; layers: MapData[] } =>
          group.category !== null
      ),
    [layers, categories]
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {groups.map(({ category, layers }) => {
        const tints = categoryTints(category.color);
        const name = localizedText(category.name, i18n.language);
        const ticked = layers.filter(({ id }) => selectedIds.has(id)).length;
        return (
          <Box
            key={category.id}
            role="group"
            aria-label={name}
            sx={{
              border: `1px solid ${FLOW_COLORS.line}`,
              borderRadius: "14px",
              padding: { xs: 1.5, sm: "18px 20px" },
              backgroundColor: FLOW_COLORS.white,
            }}
          >
            {/* In a narrow column the count and the button go under the description */}
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 1.5,
                rowGap: 0.5,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  flex: `1 1 ${HEADER_TEXT_MIN_WIDTH}px`,
                  minWidth: 0,
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 38,
                    height: 38,
                    flex: "none",
                    borderRadius: 2.5,
                    display: "grid",
                    placeItems: "center",
                    backgroundColor: tints.background,
                    color: tints.color,
                  }}
                >
                  <LayerCategoryIcon icon={category.icon} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Box
                    component="span"
                    sx={{
                      display: "block",
                      fontFamily: HEADING_FONT,
                      fontWeight: 700,
                      fontSize: 16,
                      color: FLOW_COLORS.ink,
                    }}
                  >
                    {name}
                  </Box>
                  <Box
                    component="span"
                    sx={{ display: "block", fontSize: 14, color: FLOW_COLORS.muted }}
                  >
                    {localizedText(category.description, i18n.language)}
                  </Box>
                </Box>
              </Box>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  flex: "none",
                  marginLeft: "auto",
                }}
              >
                <Box
                  component="span"
                  sx={{
                    flex: "none",
                    fontSize: 14,
                    color: FLOW_COLORS.muted,
                  }}
                >
                  {t("territorialAnalysis:layerPicker.tickedOfTotal", {
                    ticked,
                    count: layers.length,
                  })}
                </Box>
                <Button
                  size="small"
                  aria-label={t(
                    ticked === layers.length
                      ? "territorialAnalysis:layerPicker.clearAllIn"
                      : "territorialAnalysis:layerPicker.selectAllIn",
                    { category: name }
                  )}
                  onClick={() => onChange(layers, ticked < layers.length)}
                  sx={{
                    flex: "none",
                    minHeight: 24,
                    textTransform: "none",
                    fontSize: FONT_SIZE.sm,
                    fontWeight: 600,
                    color: FLOW_COLORS.blue,
                  }}
                >
                  {t(
                    ticked === layers.length
                      ? "territorialAnalysis:layerPicker.clearAll"
                      : "territorialAnalysis:layerPicker.selectAll"
                  )}
                </Button>
              </Box>
            </Box>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns:
                  columns === 1
                    ? "minmax(0, 1fr)"
                    : {
                        xs: "minmax(0, 1fr)",
                        sm: "repeat(2, minmax(0, 1fr))",
                        md: "repeat(3, minmax(0, 1fr))",
                      },
                gap: 1.5,
                marginTop: 2,
              }}
            >
              {layers.map((layer) => {
                const checked = selectedIds.has(layer.id);
                const coverage = coveragePeriod(layer);
                const period = coveragePeriodText(coverage, t, "standalone");
                const periodIsYears =
                  coverage.kind === "range" ||
                  coverage.kind === "from" ||
                  coverage.kind === "until";
                const name = layer.name?.trim() || layerLabel(layer);
                // Who publishes it, or else its short name
                const shortName = layerLabel(layer, "short");
                const origin =
                  layer.source?.trim() || (shortName !== name ? shortName : null);
                const resolution = layerResolution(layer, i18n.language);
                return (
                  <Box
                    key={layer.id}
                    component="label"
                    sx={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 0.5,
                      minWidth: 0,
                      padding: "10px 14px 12px 6px",
                      borderRadius: "12px",
                      border: "1.5px solid",
                      borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.line,
                      backgroundColor: checked ? FLOW_COLORS.blue25 : FLOW_COLORS.white,
                      cursor: "pointer",
                      transition: "border-color 120ms, background-color 120ms",
                      "&:hover": {
                        borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.blueLine,
                      },
                    }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(event) => onChange([layer], event.target.checked)}
                      size="small"
                      sx={{
                        paddingY: 0.25,
                        "&.Mui-checked": { color: FLOW_COLORS.blue },
                        "&.Mui-focusVisible": FOCUS_RING,
                      }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Box
                        component="span"
                        sx={{
                          display: "block",
                          fontSize: 14,
                          fontWeight: 600,
                          color: FLOW_COLORS.ink,
                        }}
                      >
                        {name}
                      </Box>
                      {origin && <ClampedSource text={origin} />}
                      {(period || resolution) && (
                        <Box
                          component="span"
                          sx={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 0.75,
                            marginTop: 0.75,
                          }}
                        >
                          {period &&
                            (periodIsYears ? (
                              <Tag>{period}</Tag>
                            ) : (
                              <Tooltip title={period}>
                                <Tag>{period}</Tag>
                              </Tooltip>
                            ))}
                          {resolution && <ResolutionTag text={resolution} />}
                        </Box>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};
