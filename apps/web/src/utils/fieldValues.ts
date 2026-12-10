import type { CustomUploadField } from "@/interfaces/UploadField";
import { formatReportDate } from "@/utils/dates";
import { readProductionDay } from "@/utils/productionDate";
import { formatDeclaredNumber } from "@/utils/numbers";

export type FieldValue = { text: string; href: string | null };

// `new URL` repairs `https:x`, `http:/x` and backslashes, while the API's `urlparse`
// (apps/api/app/utils/url.py) leaves the host empty, so require `//` and a host first.
const HTTP_AUTHORITY = /^https?:\/\/[^/?#]/i;

/** True only for an absolute `http` or `https` URL: the values are user-uploaded. */
export const isHttpUrl = (text: string): boolean => {
  if (!HTTP_AUTHORITY.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && url.host !== "";
  } catch {
    return false;
  }
};

/** A custom field's value as the app shows it, by the field's type. */
export const formatFieldValue = (
  value: string | number,
  type: CustomUploadField["type"],
  language: string
): FieldValue => {
  if (type === "number") {
    return {
      text: typeof value === "number" ? formatDeclaredNumber(value, language) : value,
      href: null,
    };
  }
  if (type === "date") {
    return { text: formatReportDate(String(value), language), href: null };
  }
  if (type === "link") {
    const text = String(value);
    return { text, href: isHttpUrl(text) ? text : null };
  }
  return { text: String(value), href: null };
};

export const TEXT_MAX_LENGTH = 500;
export const VALUE_MAX_LENGTH = 2048;
export const MAX_ECHOED = 40;

// The API's number formats (apps/api/app/utils/numbers.py), spaces already removed.
// An invalid one is the API's 400, so keep them the same.
export const NUMBER_FORMATS: Record<"es" | "en", RegExp> = {
  en: /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/,
  es: /^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/,
};

// One separator, "." or ",", followed by exactly three digits, after one to three
// digits that don't start with 0: "1.200" is 1200 for some and 1.2 for others.
const AMBIGUOUS_NUMBER = /^-?[1-9]\d{0,2}[.,]\d{3}$/;
export const isAmbiguousNumber = (raw: unknown): boolean =>
  typeof raw === "string" && AMBIGUOUS_NUMBER.test(raw.trim().replace(/ /g, ""));

/** The core columns whose text numbers a reader checks for ambiguity. */
export const AMBIGUOUS_CORE_COLUMNS = ["productionQuantity", "area"] as const;

export type CustomValue =
  | { kind: "empty" }
  | { kind: "ambiguous" }
  | { kind: "value"; value: string | number }
  | { kind: "invalid" }
  | { kind: "tooLong"; max: number };

/** A custom field's cell as `POST /farms/parse` reads it (apps/api/app/modules/farms/fields.py). */
export const readCustomValue = (
  raw: unknown,
  type: CustomUploadField["type"],
  language: string
): CustomValue => {
  if (raw === null || raw === undefined) return { kind: "empty" };
  if (typeof raw === "string") {
    if (raw.length > VALUE_MAX_LENGTH)
      return { kind: "tooLong", max: VALUE_MAX_LENGTH };
    if (raw.trim() === "") return { kind: "empty" };
  }

  if (type === "number") {
    if (typeof raw === "number")
      return Number.isFinite(raw) ? { kind: "value", value: raw } : { kind: "invalid" };
    if (isAmbiguousNumber(raw)) return { kind: "ambiguous" };
    const text = typeof raw === "string" ? raw.trim() : "";
    return NUMBER_FORMATS[language === "es" ? "es" : "en"].test(
      text.replace(/ /g, "")
    )
      ? { kind: "value", value: text }
      : { kind: "invalid" };
  }

  if (type === "date") {
    const day = readProductionDay(raw);
    return day ? { kind: "value", value: day } : { kind: "invalid" };
  }

  const text =
    typeof raw === "string"
      ? raw.trim()
      : raw instanceof Date
        ? (readProductionDay(raw) ?? "")
        : String(raw);
  if (type === "text" && text.length > TEXT_MAX_LENGTH)
    return { kind: "tooLong", max: TEXT_MAX_LENGTH };
  if (type === "link" && !isHttpUrl(text)) return { kind: "invalid" };
  return text ? { kind: "value", value: text } : { kind: "invalid" };
};

export const echoFieldValue = (raw: unknown): string => {
  const text = raw instanceof Date ? (readProductionDay(raw) ?? "") : String(raw);
  return text.length > MAX_ECHOED ? `${text.slice(0, MAX_ECHOED)}…` : text;
};
