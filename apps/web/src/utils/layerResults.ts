import type {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";

// The one place that turns a layer result into ok / flagged / unknown. Every screen,
// counter and the PDF classify through here: a rule decided anywhere else can invert a
// polarity or count a missing result as clean, with no visible error.

/**
 * `avoid`: overlapping the layer is the finding (deforestation, protected areas).
 * `required`: not overlapping it is the finding (agricultural frontier).
 */
export type Polarity = LayerCategory["polarity"];

export interface ClassificationRule {
  polarity: Polarity;
  /** In percent (0-100). A finding strictly above it is flagged. */
  thresholdPercentage: number;
}

/** `unknown`: the API could not compute the result (`null`), or there is none. */
export type ResultClass = "ok" | "flagged" | "unknown";

// How far below 1 a value can be and still count as the whole farm. A farm covered
// entirely sums its pixels' slivers and comes back from the API up to ~5e-12 below 1,
// far more than the classification's few ULPs: with a threshold of 0 it would be
// flagged as outside. 1e-10 of a 1,000 ha farm is 10 cm².
export const NEAR_FULL_TOLERANCE = 1e-10;

/**
 * The share of the farm that counts as a finding, between 0 and 1. A `required`
 * result within NEAR_FULL_TOLERANCE of 1 has none; an `avoid` one is never rounded,
 * so a tiny loss stays a finding.
 */
export const findingRatio = (value: number, polarity: Polarity): number => {
  if (polarity === "avoid") return value;
  const outside = 1 - value;
  return outside <= NEAR_FULL_TOLERANCE ? 0 : outside;
};

// Floating point puts a finding that is exactly on the threshold a hair above it:
// 100 × 0.07 is 7.000000000000001 and 100 × (1 − 0.58) is 42.00000000000001, which
// would flag a farm sitting on a 7% or 42% threshold. A finding is above the
// threshold only when it beats it by more than that rounding error: a few units in
// the last place (ULPs) at the scale of the numbers compared. For `required`, 1 − value
// is rounded at the scale of 1 (100 in percent), however small the finding.
// The tolerance is relative, not a fixed resolution, because the API accepts
// thresholds as small as it likes (see formatResultPercentage).
const ROUNDING_ULPS = 8;

const isAboveThreshold = (
  findingPercentage: number,
  thresholdPercentage: number,
  polarity: Polarity
) => {
  const scale = Math.max(
    Math.abs(findingPercentage),
    Math.abs(thresholdPercentage),
    polarity === "required" ? 100 : 0
  );
  return (
    findingPercentage - thresholdPercentage >
    ROUNDING_ULPS * Number.EPSILON * scale
  );
};

/** A farm's area against a layer's pixel. */
export interface ResultScale {
  /** The farm's area in m², as the API sends it: null or negative when unknown. */
  farmArea: number | null | undefined;
  /** The layer's nominal pixel size in meters (`MapData.pixelSize`). */
  pixelSize: number;
}

// Written in place, not with polygons.ts's knownArea: polygons.ts imports numbers.ts,
// which imports this module, so the import would close a cycle. The -1 sentinel of a
// failed area is only compared here, never used in arithmetic.
/** `pixelSize` when the farm is smaller than one pixel of the layer; null otherwise. */
export const notAssessableAt = (scale: ResultScale | null): number | null => {
  const area = scale?.farmArea;
  if (scale === null || typeof area !== "number" || !Number.isFinite(area) || !(area > 0))
    return null;
  if (!Number.isFinite(scale.pixelSize) || !(scale.pixelSize > 0)) return null;
  return area < scale.pixelSize ** 2 ? scale.pixelSize : null;
};

/** The scale of a farm on a layer. */
export const resultScale = (
  farm: { polygon: { area: number | null } },
  layer: Pick<MapData, "pixelSize">
): ResultScale => ({ farmArea: farm.polygon.area, pixelSize: layer.pixelSize });

/**
 * A `null` rule means the layer's category is unknown (disabled or deleted after the
 * analysis): its results are `unknown`, never read with another category's rule. So is
 * a result of a farm smaller than one pixel of the layer (not assessable, see
 * notAssessableAt), whatever its value. A `null` scale means no farm and layer pair.
 */
export const classifyResult = (
  value: number | null | undefined,
  rule: ClassificationRule | null,
  scale: ResultScale | null
): ResultClass => {
  if (value === null || value === undefined || rule === null) return "unknown";
  if (notAssessableAt(scale) !== null) return "unknown";
  return isAboveThreshold(
    100 * findingRatio(value, rule.polarity),
    rule.thresholdPercentage,
    rule.polarity
  )
    ? "flagged"
    : "ok";
};

/** The rule of a category's layers. */
export const categoryRule = (
  category: Pick<LayerCategory, "polarity" | "thresholdPercentage">
): ClassificationRule => ({
  polarity: category.polarity,
  thresholdPercentage: category.thresholdPercentage,
});

/** The category of a layer among a country's categories, or null if it isn't there. */
export const layerCategory = (
  layer: Pick<MapData, "categoryId">,
  categories: LayerCategory[]
): LayerCategory | null =>
  categories.find(({ id }) => id === layer.categoryId) ?? null;

/** The rule of a layer, or null when its category isn't among `categories`. */
export const layerRule = (
  layer: Pick<MapData, "categoryId">,
  categories: LayerCategory[]
): ClassificationRule | null => {
  const category = layerCategory(layer, categories);
  return category ? categoryRule(category) : null;
};

/**
 * The farms of each class for one layer. A farm with no result in `mapResults`
 * (or no `mapResults` at all) is `unknown`, and so is one smaller than the layer's pixel.
 */
export const groupFarmsByResult = <
  Farm extends { id: string; polygon: { area: number | null } },
>(
  farms: Farm[],
  mapResults: Pick<LayerAnalysisMapResults, "farmResults"> | undefined,
  rule: ClassificationRule | null,
  layer: Pick<MapData, "pixelSize"> | null
): Record<ResultClass, Farm[]> => {
  const valueByFarm = new Map(
    mapResults?.farmResults.map(({ farmId, value }) => [farmId, value])
  );
  const groups: Record<ResultClass, Farm[]> = {
    ok: [],
    flagged: [],
    unknown: [],
  };
  farms.forEach((farm) => {
    groups[
      classifyResult(
        valueByFarm.get(farm.id),
        rule,
        layer ? resultScale(farm, layer) : null
      )
    ].push(farm);
  });
  return groups;
};

/**
 * A farm's class in a category, from its class in each of the category's layers: a
 * finding in any layer is a finding; otherwise an `ok` in any layer is `ok`; only a
 * category with no layer `ok` or `flagged` is `unknown`.
 */
export const classifyFarmInCategory = (classes: ResultClass[]): ResultClass => {
  if (classes.includes("flagged")) return "flagged";
  if (classes.includes("ok")) return "ok";
  return "unknown";
};

export interface LayerGroup<Layer> {
  /** Null for the layers whose category isn't among the country's categories. */
  category: LayerCategory | null;
  layers: Layer[];
}

/**
 * Layers by category, in the order of `categories` (the API's), each group's layers
 * by id. Categories without layers are left out. Layers whose category is missing
 * come last, in a group with a null category.
 */
export const groupLayersByCategory = <Layer extends Pick<MapData, "id" | "categoryId">>(
  layers: Layer[],
  categories: LayerCategory[]
): LayerGroup<Layer>[] => {
  const byId = (a: Layer, b: Layer) => a.id - b.id;
  const groups: LayerGroup<Layer>[] = categories
    .map((category) => ({
      category,
      layers: layers.filter(({ categoryId }) => categoryId === category.id).sort(byId),
    }))
    .filter(({ layers }) => layers.length > 0);
  const known = new Set(categories.map(({ id }) => id));
  const orphans = layers.filter(({ categoryId }) => !known.has(categoryId)).sort(byId);
  if (orphans.length > 0) groups.push({ category: null, layers: orphans });
  return groups;
};
