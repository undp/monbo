import type { TFunction } from "i18next";
import { AdminApiError } from "@/api/adminLayers";
import type { FieldRefusal, UploadField } from "@/interfaces/UploadField";
import { apiParamsOptions } from "@/utils/apiParams";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";

const CODES: readonly FieldRefusal["code"][] = [
  "label_line_break",
  "label_fixed_header",
  "label_geo_name",
  "label_export_name",
  "label_used",
  "label_is_key",
  "custom_fields_cap",
];

const coded = (error: unknown): Partial<FieldRefusal> | null => {
  if (!(error instanceof AdminApiError)) return null;
  const detail = error.detail;
  return detail && typeof detail === "object" && !Array.isArray(detail)
    ? (detail as Partial<FieldRefusal>)
    : null;
};

/**
 * The sentence for a coded refusal of the field routes, in the admin's language, with
 * the other field named by its label. Null for a string detail or a code the web
 * doesn't know.
 */
export const fieldRefusalMessage = (
  error: unknown,
  t: TFunction,
  fields: UploadField[],
  language: string
): string | null => {
  const detail = coded(error);
  if (!detail?.code || !CODES.includes(detail.code)) return null;
  const params: Record<string, string | number> = { ...detail.params };
  const key = params.field;
  if (typeof key === "string") {
    const other = fields.find((field) => field.id === key);
    params.field = other ? localizedText(other.label, language) : key;
  }
  return t(`admin:fields:refusals:${detail.code}`, { ...apiParamsOptions(params), ...AS_TEXT });
};

/** The English message of a coded refusal the web has no sentence for. */
export const codedRefusalMessage = (error: unknown): string | null => {
  const message = coded(error)?.message;
  return typeof message === "string" && message.trim() ? message : null;
};
