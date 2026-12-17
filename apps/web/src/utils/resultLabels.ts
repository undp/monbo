import type { TFunction } from "i18next";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { ResultScale } from "./layerResults";
import { layerResult } from "./layerCategories";
import { AS_TEXT } from "./asText";

/**
 * The text of a layer result in stage 2 (results table and map popup), from its
 * class under the layer's category: the category's `ok` label; the percentage and the
 * `flagged` label; or "no data". A layer whose category is missing (null) has no
 * rule, so every result is "no data". A farm smaller than the layer's pixel is "not
 * assessable at N m". It reads the result as `layerResult` does (so stage 2 and the
 * PDF agree on the class and the percentage), in one line. A point's percentage means
 * nothing, so a flagged point shows only its label; a polygon's is a share of its area,
 * or the part inside a `required` layer.
 */
export const layerResultText = (
  value: number | null | undefined,
  category: LayerCategory | null,
  t: TFunction,
  language: string,
  scale: ResultScale | null,
  isPoint: boolean
): string => {
  const { resultClass, shareSide, shareText, shareLabel, label } = layerResult(
    value,
    category,
    t,
    language,
    scale
  );
  if (resultClass !== "flagged" || isPoint) return label;
  if (shareSide === "inside") return `${shareLabel} · ${label}`;
  // A finding under 0.1% with a threshold of 0 reads "< 0,1%", never "0%" next to
  // the flagged label (formatResultPercentage).
  return `${t("common:layerResults:findingOfArea", {
    finding: shareText,
    ...AS_TEXT,
  })} · ${label}`;
};
