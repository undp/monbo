import type { TFunction } from "i18next";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { layerLabel } from "./layerLabel";
import { DATE_ONLY, formatReportDate } from "./dates";

/** How a layer's coverage compares with a farm's production period. */
export type ProductionCoverage =
  | {
      kind: "incomplete";
      months: number;
      coverageEnd: string;
      productionEnd: string;
    }
  | { kind: "unknown" };

/** A day's month as a running count, read from the text (never through Date). */
const monthIndex = (day: string) =>
  Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));

/**
 * null when the layer covers the production period, or when the comparison doesn't
 * apply (a non-temporal or unknown category).
 */
export const productionCoverage = (
  periodEnd: string | null,
  productionEnd: string | null,
  category: LayerCategory | null
): ProductionCoverage | null => {
  if (productionEnd === null) return null;
  if (!category?.temporal) return null;
  if (periodEnd === null || !DATE_ONLY.test(periodEnd)) return { kind: "unknown" };
  if (productionEnd <= periodEnd) return null;
  const months = monthIndex(productionEnd) - monthIndex(periodEnd);
  return {
    kind: "incomplete",
    months: Math.max(1, months),
    coverageEnd: periodEnd,
    productionEnd,
  };
};

export interface CoverageGroup {
  coverageEnd: string;
  productionEnd: string;
  months: number;
  layers: MapData[];
}

export interface CategoryCoverage {
  /** One group per distinct coverage end, in the layers' order. */
  incomplete: CoverageGroup[];
  /** Temporal layers without a valid periodEnd. */
  unknown: MapData[];
  /** The category's layers in the report. */
  layerCount: number;
}

/** null when no layer of the category adds a notice (covered, or not temporal). */
export const categoryCoverage = (
  layers: MapData[],
  productionEnd: string | null,
  category: LayerCategory | null
): CategoryCoverage | null => {
  if (productionEnd === null) return null;
  const incomplete: CoverageGroup[] = [];
  const unknown: MapData[] = [];
  for (const layer of layers) {
    const coverage = productionCoverage(layer.periodEnd, productionEnd, category);
    if (coverage?.kind === "unknown") unknown.push(layer);
    if (coverage?.kind !== "incomplete") continue;
    const group = incomplete.find((g) => g.coverageEnd === coverage.coverageEnd);
    if (group) group.layers.push(layer);
    else
      incomplete.push({
        coverageEnd: coverage.coverageEnd,
        productionEnd: coverage.productionEnd,
        months: coverage.months,
        layers: [layer],
      });
  }
  if (!incomplete.length && !unknown.length) return null;
  return { incomplete, unknown, layerCount: layers.length };
};

/**
 * How a coverage notice names some of a category's layers: "las N capas" when they
 * are all of them, otherwise their short labels.
 */
export const coverageLayerNames = (
  layers: MapData[],
  categoryLayerCount: number,
  t: TFunction,
  language: string
): string =>
  layers.length > 1 && layers.length === categoryLayerCount
    ? t("reportGeneration:categoryCoverage:allLayers", { count: layers.length })
    : new Intl.ListFormat(language, { type: "conjunction" }).format(
        layers.map((layer) => layerLabel(layer, "short"))
      );

/** The lines the report prints for a category: incomplete groups, then the unknown one. */
export const categoryCoverageLines = (
  coverage: CategoryCoverage,
  t: TFunction,
  language: string
): string[] => {
  const names = (layers: MapData[]) =>
    coverageLayerNames(layers, coverage.layerCount, t, language);
  const lines = coverage.incomplete.map((group) =>
    t("reportGeneration:categoryCoverage:incomplete", {
      count: group.months,
      layers: names(group.layers),
      coverageEnd: formatReportDate(group.coverageEnd, language),
      productionEnd: formatReportDate(group.productionEnd, language),
    })
  );
  if (coverage.unknown.length)
    lines.push(
      t("reportGeneration:categoryCoverage:unknown", {
        layers: names(coverage.unknown),
      })
    );
  return lines;
};
