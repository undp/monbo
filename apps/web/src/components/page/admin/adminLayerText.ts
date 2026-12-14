import type {
  AdminCategories,
  AdminLanguage,
  AdminLayer,
} from "@/interfaces/AdminLayer";
import { layerLabel } from "@/utils/layerLabel";
import type { Polarity } from "@/utils/layerResults";
import { localizedText } from "@/utils/localizedText";

/**
 * A layer's name or alias in `language`, else in the other one, else its id. The
 * alias carries the coverage years, as the public app labels the layer.
 */
export const adminLayerText = (
  layer: Pick<AdminLayer, "id" | "attributes" | "period_start" | "period_end">,
  key: "name" | "alias",
  language: AdminLanguage
) => {
  const text =
    layer.attributes[language]?.[key] ??
    layer.attributes[language === "es" ? "en" : "es"]?.[key];
  if (text == null) return `#${layer.id}`;
  return key === "alias" ? layerLabel({ id: layer.id, name: null, alias: text, periodStart: layer.period_start, periodEnd: layer.period_end }, "short") : text;
};

/** The admin's language from i18next's (Spanish unless English). */
export const adminLanguage = (language: string): AdminLanguage =>
  language.startsWith("en") ? "en" : "es";

/** A category's name in `language`, or its raw id when the list doesn't have it. */
export const categoryName = (
  categories: AdminCategories | null,
  categoryId: string,
  language: string
) => {
  const category = categories?.categories.find(({ id }) => id === categoryId);
  return category ? localizedText(category.name, language) : categoryId;
};

/** The raster section's explanation of what the 1s mark under a polarity. */
export const rasterGuideKey = (polarity: Polarity) => `admin:raster:guide:${polarity}`;

/** A layer's saved category as the raster section needs it, or null when unknown. */
export const layerCategoryFor = (
  categories: AdminCategories | null,
  categoryId: string,
  language: string
): { name: string; polarity: Polarity } | null => {
  const category = categories?.categories.find(({ id }) => id === categoryId);
  return category
    ? { name: localizedText(category.name, language), polarity: category.polarity }
    : null;
};
