import type {
  AdminCategories,
  AdminLanguage,
  AdminLayer,
} from "@/interfaces/AdminLayer";
import type { Polarity } from "@/utils/layerResults";
import { localizedText } from "@/utils/localizedText";

/** A layer's name or alias in `language`, else in the other one, else its id. */
export const adminLayerText = (
  layer: Pick<AdminLayer, "id" | "attributes">,
  key: "name" | "alias",
  language: AdminLanguage
) =>
  layer.attributes[language]?.[key] ??
  layer.attributes[language === "es" ? "en" : "es"]?.[key] ??
  `#${layer.id}`;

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
