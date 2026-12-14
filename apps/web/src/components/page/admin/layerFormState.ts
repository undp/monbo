import {
  ADMIN_LANGUAGES,
  AdminCategory,
  AdminLanguage,
  AdminLayer,
  LayerAttributes,
  LayerInput,
  OPTIONAL_ATTRIBUTE_KEYS,
  StoredAttributes,
} from "@/interfaces/AdminLayer";

// The form's values: what the user types, converted to LayerInput on save.
export interface LayerFormValues {
  // Empty until the admin chooses one: a new layer has no default category
  category_id: string;
  pixel_size: string;
  baseline: string;
  compared_against: string;
  period_start: string;
  period_end: string;
  dataset_version: string;
  dataset_release_date: string;
  // useFieldArray needs objects, not plain strings
  references: { url: string }[];
  attributes: Record<AdminLanguage, Record<keyof LayerAttributes, string>>;
  considerations: Record<AdminLanguage, string>;
}

const emptyAttributes = (): Record<keyof LayerAttributes, string> => ({
  name: "",
  alias: "",
  coverage: "",
  source: "",
  resolution: "",
  updateFrequency: "",
});

export const toFormValues = (layer?: AdminLayer): LayerFormValues => {
  const attributes = {} as LayerFormValues["attributes"];
  const considerations = {} as LayerFormValues["considerations"];
  for (const language of ADMIN_LANGUAGES) {
    const stored: Partial<StoredAttributes> = layer?.attributes[language] ?? {};
    attributes[language] = emptyAttributes();
    for (const key of Object.keys(attributes[language]) as (keyof LayerAttributes)[]) {
      attributes[language][key] = stored[key] ?? "";
    }
    considerations[language] = layer?.considerations[language] ?? "";
  }
  return {
    category_id: layer?.category_id ?? "",
    pixel_size: layer ? (layer.pixel_size === null ? "" : String(layer.pixel_size)) : "30",
    // New layers start at 2020, the baseline most layers use
    baseline: layer?.baseline != null ? String(layer.baseline) : "2020",
    compared_against:
      layer?.compared_against != null ? String(layer.compared_against) : "",
    period_start: layer?.period_start ?? "",
    period_end: layer?.period_end ?? "",
    dataset_version: layer?.dataset_version ?? "",
    dataset_release_date: layer?.dataset_release_date ?? "",
    references: (layer?.references ?? []).map((url) => ({ url })),
    attributes,
    considerations,
  };
};

/**
 * The layer to save. Years go only with a temporal category, as numbers, and as
 * `null` for any other: the API refuses years on a non-temporal category. The typed
 * years stay in the form, so choosing another category and back keeps them.
 */
export const toLayerInput = (
  values: LayerFormValues,
  category: Pick<AdminCategory, "temporal"> | null
): LayerInput => {
  const attributes = {} as LayerInput["attributes"];
  const considerations = {} as NonNullable<LayerInput["considerations"]>;
  for (const language of ADMIN_LANGUAGES) {
    const fields = values.attributes[language];
    attributes[language] = {
      name: fields.name.trim(),
      alias: fields.alias.trim(),
    };
    for (const key of OPTIONAL_ATTRIBUTE_KEYS) {
      const value = fields[key].trim();
      if (value) attributes[language][key] = value;
    }
    considerations[language] = values.considerations[language].trim() || null;
  }
  return {
    category_id: values.category_id,
    pixel_size: Number(values.pixel_size),
    baseline: category?.temporal ? Number(values.baseline) : null,
    compared_against: category?.temporal ? Number(values.compared_against) : null,
    // Always sent: a PUT replaces the layer, so leaving one out would clear it
    period_start: values.period_start.trim() || null,
    period_end: values.period_end.trim() || null,
    dataset_version: values.dataset_version.trim() || null,
    dataset_release_date: values.dataset_release_date.trim() || null,
    references: values.references.map((r) => r.url.trim()).filter(Boolean),
    attributes,
    considerations,
  };
};

// Validation rules for react-hook-form, mirroring the API's. Each returns true or
// the translation key of the problem.
// The API's rule (`alias_year_problem`): the years come from the coverage period.
const ALIAS_YEAR = /(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)/;

const isYear = (value: string) =>
  /^\d{4}$/.test(value.trim()) && Number(value) >= 1900 && Number(value) <= 2100;

// Empty, or a real calendar date as yyyy-mm-dd with a year from 1900 to 2100.
const isIsoDate = (value: string) => {
  if (value === "") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 2100) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/**
 * The categories a layer can be saved in: the enabled ones, and its current one
 * while disabled (the API lets an edit keep it). A category that doesn't resolve
 * is not in the API's list, so it can't be chosen.
 */
export const usableCategories = (
  categories: AdminCategory[],
  currentCategoryId: string | null
) =>
  categories.filter(
    (category) => category.enabled || category.id === currentCategoryId
  );

/** Whether the chosen category has a baseline and a comparison year. */
const isTemporal = (categories: AdminCategory[], categoryId: string) =>
  categories.find(({ id }) => id === categoryId)?.temporal ?? false;

/**
 * The rules that depend on the country's categories: the category itself, and the
 * years, which only count for a temporal category (they aren't shown otherwise).
 */
export const categoryValidators = (
  categories: AdminCategory[],
  currentCategoryId: string | null
) => ({
  category: (value: string) => {
    if (!value) return "admin:form:errors:category";
    return (
      usableCategories(categories, currentCategoryId).some(({ id }) => id === value) ||
      "admin:form:errors:categoryInvalid"
    );
  },
  baseline: (value: string, values: LayerFormValues) =>
    !isTemporal(categories, values.category_id) || validators.baseline(value, values),
  comparedAgainst: (value: string, values: LayerFormValues) =>
    !isTemporal(categories, values.category_id) || validators.year(value),
});

export const validators = {
  required: (value: string) => value.trim() !== "" || "admin:form:errors:required",
  alias: (value: string) => {
    const required = validators.required(value);
    if (required !== true) return required;
    return !ALIAS_YEAR.test(value) || "admin:form:errors:aliasYear";
  },
  pixelSize: (value: string) =>
    (value.trim() !== "" && Number(value) > 0) || "admin:form:errors:positive",
  year: (value: string) => isYear(value) || "admin:form:errors:year",
  baseline: (value: string, values: LayerFormValues) => {
    if (!isYear(value)) return "admin:form:errors:year";
    if (isYear(values.compared_against) && Number(value) > Number(values.compared_against)) {
      return "admin:form:errors:baselineAfterComparison";
    }
    return true;
  },
  isoDate: (value: string) => isIsoDate(value) || "admin:form:errors:date",
  periodEnd: (value: string, values: LayerFormValues) => {
    if (!isIsoDate(value)) return "admin:form:errors:date";
    if (value && isIsoDate(values.period_start) && values.period_start > value) {
      return "admin:form:errors:periodStartAfterEnd";
    }
    return true;
  },
  datasetVersion: (value: string) =>
    value.trim().length <= 100 || "admin:form:errors:datasetVersionLength",
  reference: (value: string) =>
    !value.trim() ||
    /^https?:\/\//.test(value.trim()) ||
    "admin:form:errors:reference",
};
