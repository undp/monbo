import type { TFunction } from "i18next";
import type {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { FarmData } from "@/interfaces/Farm";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import {
  categoryRule,
  classifyResult,
  findingRatio,
  groupLayersByCategory,
  notAssessableAt,
  resultScale,
  type ResultClass,
  type ResultScale,
} from "./layerResults";
import { formatInsideShare, formatNumber, formatResultPercentage } from "./numbers";
import { AS_TEXT } from "./asText";
import { layerLabel } from "./layerLabel";
import { localizedText } from "./localizedText";

// How a layer result reads in the PDF report and the Excel and GeoJSON exports, so
// the three say the same thing. The class, the grouping by category and the
// formatting come from the shared modules (layerResults, numbers, localizedText).

export type ShareSide = "finding" | "inside";

export interface LayerResult {
  resultClass: ResultClass;
  /** The share of the farm that is a finding (0-1), or null with no data. */
  finding: number | null;
  /**
   * What the percentage shown is called. It is always the part of the farm inside
   * the layer: the finding for an `avoid` layer, and for a `required` one the part
   * that complies, whatever the result.
   */
  shareSide: ShareSide;
  /** The percentage shown ("18%", "< 2%"), or "No data". */
  shareText: string;
  /** `shareText` naming its side when it isn't the finding: "82% inside". */
  shareLabel: string;
  /** The category's ok or flagged label, or "No data". */
  label: string;
  /** The layer's pixel size in meters when the farm is smaller than one pixel. */
  notAssessableAt: number | null;
}

/**
 * A farm's result for a layer, read with the layer's category: the class from its
 * rule, the finding, the percentage shown and the category's label in `language`. A `null` or missing
 * value, or a layer without a known category, is "No data". A farm smaller than one
 * pixel of the layer (`scale`) is "Not assessable at N m", with no finding.
 */
export const layerResult = (
  value: number | null | undefined,
  category: LayerCategory | null,
  t: TFunction,
  language: string,
  scale: ResultScale | null
): LayerResult => {
  if (!category || value === null || value === undefined) {
    const noData = t("territorialAnalysis:noDataShortText");
    return {
      resultClass: "unknown",
      finding: null,
      shareSide: "finding",
      shareText: noData,
      shareLabel: noData,
      label: noData,
      notAssessableAt: null,
    };
  }
  const size = notAssessableAt(scale);
  if (size !== null) {
    const text = t("common:layerResults:notAssessable", {
      size: formatNumber(size, 0, language),
    });
    return {
      resultClass: "unknown",
      finding: null,
      shareSide: "finding",
      shareText: text,
      shareLabel: text,
      label: text,
      notAssessableAt: size,
    };
  }
  const rule = categoryRule(category);
  const resultClass = classifyResult(value, rule, scale);
  // classifyResult is "unknown" only for a null value or a not-assessable farm,
  // both handled above
  const labelClass = resultClass === "flagged" ? "flagged" : "ok";
  const required = rule.polarity === "required";
  const shareText = required
    ? formatInsideShare(value, rule.thresholdPercentage, language)
    : formatResultPercentage(value, language, rule);
  return {
    resultClass,
    finding: findingRatio(value, rule.polarity),
    shareSide: required ? "inside" : "finding",
    shareText,
    shareLabel: required
      ? t("common:layerResults:insideShare", {
          share: shareText,
          lng: language,
          ...AS_TEXT,
        })
      : shareText,
    label: localizedText(category.resultLabels[labelClass], language),
    notAssessableAt: null,
  };
};

/** "Category · Layer": a layer named with its category, for export headers. */
export const categoryLayerName = (
  layer: Pick<MapData, "id" | "name" | "alias" | "periodStart" | "periodEnd">,
  category: LayerCategory | null,
  t: TFunction,
  language = "es"
): string =>
  t("common:layerResults:categoryLayer", {
    category: category
      ? localizedText(category.name, language)
      : t("territorialAnalysis:categories.uncategorized"),
    layer: layerLabel(layer, "short"),
  });

/** One analysed layer in an export: its two localized headers and its results. */
export interface LayerResultColumns {
  /** "% finding", or "% inside the layer" for a `required` category. */
  shareHeader: string;
  resultHeader: string;
  /** A farm's result for the layer, read with its category (see `layerResult`). */
  result: (farm: Pick<FarmData, "id" | "polygon">) => LayerResult;
  /**
   * The farm's percentage column: the finding, or for a `required` category always
   * the part inside the layer, so the column has one meaning in every row. `cell` is
   * the Excel value and `text` the GeoJSON one.
   */
  share: (farm: Pick<FarmData, "id" | "polygon">) => {
    cell: number | string;
    text: string;
  };
}

/**
 * A finding as an Excel number, in percent: sortable and the same in every
 * language. Rounded to 12 significant digits, so the floating-point noise of
 * `1 − value` goes away while a finding above 0 is never written as 0. "No data"
 * stays text.
 */
export const findingPercentCell = ({
  finding,
  shareText,
}: LayerResult): number | string =>
  finding === null ? shareText : Number((finding * 100).toPrecision(12));

/**
 * The export columns of the analysed layers, two per layer (finding and result), in
 * the order of the categories and then of the layers. `maps` are the analysed
 * layers (not today's catalog, which drops a layer whose category was disabled:
 * that layer stays, with "No data"). Results whose layer is not in `maps` are left
 * out.
 */
export const layerResultColumns = (
  results: Pick<LayerAnalysisMapResults, "mapId" | "farmResults">[],
  maps: MapData[],
  categories: LayerCategory[],
  t: TFunction,
  language = "es"
): LayerResultColumns[] => {
  const layers = results.flatMap((layerResults) => {
    const map = maps.find(({ id }) => id === layerResults.mapId);
    return map
      ? [{ id: map.id, categoryId: map.categoryId, map, layerResults }]
      : [];
  });
  const named = groupLayersByCategory(layers, categories).flatMap(
    ({ category, layers }) =>
      layers.map(({ map, layerResults }) => ({
        map,
        layerResults,
        category,
        name: categoryLayerName(map, category, t, language),
      }))
  );
  const nameCount = new Map<string, number>();
  named.forEach(({ name }) => nameCount.set(name, (nameCount.get(name) ?? 0) + 1));
  return named.map(({ map, layerResults, category, name: baseName }) => {
    // Two layers with the same acronym and period would share headers, and the
    // GeoJSON would keep only one of them.
    const name = nameCount.get(baseName)! > 1 ? `${baseName} #${map.id}` : baseName;
    const valueByFarm = new Map(
      layerResults.farmResults.map(({ farmId, value }) => [farmId, value])
    );
    const result = (farm: Pick<FarmData, "id" | "polygon">) =>
      layerResult(
        valueByFarm.get(farm.id),
        category,
        t,
        language,
        resultScale(farm, map)
      );
    const insideCategory = category?.polarity === "required" ? category : null;
    return {
      shareHeader: t(
        insideCategory
          ? "common:layerResults:insideHeader"
          : "common:layerResults:findingHeader",
        { name }
      ),
      resultHeader: t("common:layerResults:resultHeader", { name }),
      result,
      share: (farm: Pick<FarmData, "id" | "polygon">) => {
        const farmResult = result(farm);
        const value = valueByFarm.get(farm.id);
        if (!insideCategory || farmResult.finding === null || value == null)
          return {
            cell: findingPercentCell(farmResult),
            text: farmResult.shareText,
          };
        return {
          // No finding: the whole farm, whatever rounding left it below 1
          cell:
            farmResult.finding === 0 ? 100 : Number((value * 100).toPrecision(12)),
          text: farmResult.shareText,
        };
      },
    };
  });
};
