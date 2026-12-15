import type { AdminCategories, AdminLayer } from "@/interfaces/AdminLayer";
import { coveragePeriod, type CoveragePeriod } from "@/utils/layerCatalog";

/**
 * A layer's period in the admin's list, as the public app shows it: its coverage
 * period, "current" when it has no years and no dates and its category is not
 * temporal, and "none" otherwise (a temporal layer without its years, or a
 * category that doesn't resolve).
 */
export type LayerPeriod = CoveragePeriod | { kind: "current" };

export const layerPeriod = (
  layer: Pick<
    AdminLayer,
    "baseline" | "compared_against" | "period_start" | "period_end" | "category_id" | "category_issue"
  >,
  categories: AdminCategories | null
): LayerPeriod => {
  const period = coveragePeriod({ periodStart: layer.period_start, periodEnd: layer.period_end, baseline: layer.baseline, comparedAgainst: layer.compared_against });
  if (period.kind !== "none") return period;
  const category = layer.category_issue
    ? undefined
    : categories?.categories.find(({ id }) => id === layer.category_id);
  if (category && !category.temporal) return { kind: "current" };
  return period;
};
