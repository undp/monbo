import type { TFunction } from "i18next";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";

/**
 * A category and its layers. `category` is null for the layers whose `categoryId`
 * names no category the country publishes: they are listed apart, never under a
 * guessed polarity or threshold.
 */
export interface CategoryLayers {
  category: LayerCategory | null;
  layers: MapData[];
}

/**
 * Groups a country's layers under its categories, both in the API's order. Every
 * category is returned, with or without layers; the layers of an unknown category
 * come last, in one group without a category.
 */
export const groupLayersByCategory = (
  categories: LayerCategory[],
  maps: MapData[]
): CategoryLayers[] => {
  const known = new Set(categories.map((category) => category.id));
  const groups: CategoryLayers[] = categories.map((category) => ({
    category,
    layers: maps.filter((map) => map.categoryId === category.id),
  }));
  const others = maps.filter((map) => !known.has(map.categoryId));
  return others.length > 0 ? [...groups, { category: null, layers: others }] : groups;
};

export type CoveragePeriod =
  | { kind: "range"; start: string; end: string }
  | { kind: "from"; start: string }
  | { kind: "until"; end: string }
  | { kind: "unreported" }
  | { kind: "content"; text: string }
  | { kind: "none" };

const yearOf = (date: string | null): string | null =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 4) : null;

/**
 * The period a layer's raster really measures, from its coverage dates. A layer with
 * years but no usable dates is "unreported", never labelled with its analysis years;
 * a layer without years keeps its content date.
 */
export const coveragePeriod = (
  map: Pick<MapData, "periodStart" | "periodEnd" | "baseline" | "comparedAgainst" | "contentDate">
): CoveragePeriod => {
  const start = yearOf(map.periodStart);
  const end = yearOf(map.periodEnd);
  if (start && end) return { kind: "range", start, end };
  if (start) return { kind: "from", start };
  if (end) return { kind: "until", end };
  if (map.baseline !== null || map.comparedAgainst !== null) return { kind: "unreported" };
  return map.contentDate ? { kind: "content", text: map.contentDate } : { kind: "none" };
};

/**
 * `cell` drops the "Coverage period" prefix (the column or row already says it),
 * `standalone` keeps it only for an unknown period, `labelled` always has it, and
 * `inline` reads inside a sentence, so it is lower case.
 */
export type CoveragePeriodForm = "cell" | "standalone" | "labelled" | "inline";

export const coveragePeriodText = (
  period: CoveragePeriod,
  t: TFunction,
  form: CoveragePeriodForm
): string | null => {
  switch (period.kind) {
    case "range": {
      const text =
        period.start === period.end
          ? period.start
          : t("common:coveragePeriod:range", { start: period.start, end: period.end });
      return form === "labelled" ? t("common:coveragePeriod:labelled", { period: text }) : text;
    }
    case "from":
    case "until": {
      const suffix = form === "inline" ? "Inline" : "";
      const text =
        period.kind === "from"
          ? t(`common:coveragePeriod:from${suffix}`, { start: period.start })
          : t(`common:coveragePeriod:until${suffix}`, { end: period.end });
      return form === "labelled" ? t("common:coveragePeriod:labelled", { period: text }) : text;
    }
    case "unreported":
      if (form === "inline") return t("common:coveragePeriod:unreportedInline");
      return form === "cell"
        ? t("common:coveragePeriod:unreported")
        : t("common:coveragePeriod:unreportedLabelled");
    case "content":
      return period.text;
    case "none":
      return null;
  }
};

/**
 * Whether an address a country's admin wrote (a reference, a link in a layer's
 * considerations) may be a link: only web addresses. Anything else, from
 * `javascript:` to a path of this app or `mailto:`, is shown as text.
 */
export const isWebUrl = (url: string | null | undefined): url is string =>
  !!url && /^https?:\/\//i.test(url);
