import type { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { type FieldValue, formatFieldValue, isHttpUrl } from "@/utils/fieldValues";
import { localizedText } from "@/utils/localizedText";

export type FarmFieldRow = { id: string; label: string; values: FieldValue[] };

const isBlank = (value: string | number): boolean =>
  typeof value === "string" && !value.trim();

const PRODUCTION_FIELD_IDS: ReadonlySet<string> = new Set([
  "productionDate",
  "productionDateEnd",
  "production",
  "cropType",
]);

const valuesOf = (
  farm: FarmData,
  field: UploadField,
  language: string,
  documentName: (number: number) => string
): FieldValue[] => {
  if (field.id === "documents") {
    return farm.documents.map((document, index) => ({
      text: document.name.trim() || documentName(index + 1),
      href: isHttpUrl(document.url) ? document.url : null,
    }));
  }
  if (field.kind === "custom") {
    const value = farm.attributes[field.id];
    return value === undefined || isBlank(value)
      ? []
      : [formatFieldValue(value, field.type, language)];
  }
  const text = field.id === "region" ? farm.region : farm.association;
  return text === null || isBlank(text) ? [] : [{ text, href: null }];
};

/**
 * The farm's configurable fields (builtin and custom) that are enabled in its
 * country and have a value, in the country's order. Core fields other than the documents have rows of their own, and the
 * production fields have none.
 */
export const configurableFieldRows = (
  farm: FarmData,
  fields: readonly UploadField[],
  language: string,
  documentName: (number: number) => string
): FarmFieldRow[] =>
  fields.flatMap((field) => {
    if ((field.kind === "core" && field.id !== "documents") || PRODUCTION_FIELD_IDS.has(field.id) || !field.enabled) return [];
    const values = valuesOf(farm, field, language, documentName);
    if (!values.length) return [];
    return [{ id: field.id, label: localizedText(field.label, language), values }];
  });
