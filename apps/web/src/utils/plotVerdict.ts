import type { TFunction } from "i18next";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { coveragePeriod, coveragePeriodText } from "./layerCatalog";
import { layerLabel } from "./layerLabel";
import { classifyFarmInCategory, type ResultClass } from "./layerResults";

// A farm's verdict across its temporal layers. The rule that combines classes lives in
// layerResults.ts (classifyFarmInCategory); this file only picks which layers count.

export interface PlotVerdictLayer {
  map: Pick<
    MapData,
    | "id"
    | "name"
    | "alias"
    | "periodStart"
    | "periodEnd"
    | "baseline"
    | "comparedAgainst"
    | "contentDate"
  >;
  /** Null when the layer's category isn't among the country's categories. */
  category: Pick<LayerCategory, "temporal"> | null;
  resultClass: ResultClass;
  /** The layer's pixel size when the farm is smaller than one pixel of it. */
  notAssessableAt: number | null;
}

export interface PlotVerdict {
  resultClass: ResultClass;
  /** The layers the verdict read, in the order given. */
  layers: PlotVerdictLayer[];
}

/**
 * The verdict over the layers of a temporal category, or of an unknown one (which may
 * be the deforestation category disabled after the analysis, so it counts as
 * `unknown`, never as clean). Null when no layer is kept: there is nothing to judge.
 */
export const plotVerdict = (layers: PlotVerdictLayer[]): PlotVerdict | null => {
  const kept = layers.filter(
    ({ category }) => category === null || category.temporal
  );
  if (kept.length === 0) return null;
  return {
    resultClass: classifyFarmInCategory(kept.map(({ resultClass }) => resultClass)),
    layers: kept,
  };
};

/**
 * The coverage period of each layer, worded for a sentence ("2021–2023", "desde 2021",
 * "hasta 2023"), and whether they are all the same. A layer whose period is not a
 * coverage one (unreported, a content date, nothing) says the period is not reported,
 * never a year.
 */
export const verdictPeriod = (
  layers: Pick<PlotVerdictLayer, "map">[],
  t: TFunction
): { periods: string[]; same: boolean } => {
  const periods = layers.map(({ map }) => {
    const period = coveragePeriod(map);
    const text =
      period.kind === "range" ||
      period.kind === "from" ||
      period.kind === "until"
      ? coveragePeriodText(period, t, "inline")
      : null;
    return text ?? t("common:coveragePeriod:unreportedInline");
  });
  return { periods, same: periods.every((period) => period === periods[0]) };
};

/**
 * The layers' short labels without a trailing year range ("GFW 2020-2023" → "GFW"): the
 * sentence states the coverage period itself, and the alias's years are another one.
 * Layers left with the same name keep their full alias, since the years are all that
 * tells them apart.
 */
export const verdictLayerNames = (
  layers: Pick<PlotVerdictLayer, "map">[]
): string[] => {
  const labels = layers.map(({ map }) => layerLabel(map, "short"));
  const stripped = labels.map(
    (label) => label.replace(/\s*\d{4}\s*[-–]\s*\d{4}$/, "") || label
  );
  return stripped.map((name, i) =>
    stripped.indexOf(name) !== stripped.lastIndexOf(name) ? labels[i] : name
  );
};

/** The verdict's not-assessable layers, by pixel size, ascending: [{ size: 30, names: ["GFW", "TMF"] }]. */
export const notAssessableGroups = (
  layers: PlotVerdictLayer[]
): { size: number; names: string[] }[] => {
  const names = verdictLayerNames(layers);
  const groups = new Map<number, string[]>();
  layers.forEach(({ notAssessableAt }, i) => {
    if (notAssessableAt !== null)
      groups.set(notAssessableAt, [...(groups.get(notAssessableAt) ?? []), names[i]]);
  });
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([size, names]) => ({ size, names }));
};
