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

// The API's number format (apps/api/app/utils/numbers.py, NUMBER_FORMAT), spaces
// already removed. A text that fails it is the API's 400, so keep them identical.
export const NUMBER_FORMAT = /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/;

export const isTextNumber = (raw: unknown): boolean =>
  typeof raw === "string" && NUMBER_FORMAT.test(raw.trim().replace(/ /g, ""));

/** A text number as the upload files and the API read it, or null if it isn't one. */
export const parseTextNumber = (raw: string): number | null => {
  const text = raw.trim().replace(/ /g, "");
  return NUMBER_FORMAT.test(text) ? Number(text.replace(/,/g, "")) : null;
};

/** The core columns whose text numbers a reader checks. */
export const CORE_NUMBER_COLUMNS = ["productionQuantity", "area"] as const;

/** A core number that is text, not blank and not written as the API reads it. */
export const isInvalidCoreNumber = (raw: unknown): boolean =>
  typeof raw === "string" && raw.trim() !== "" && !isTextNumber(raw);

export type CustomValue =
  | { kind: "empty" }
  | { kind: "value"; value: string | number }
  | { kind: "invalid" }
  | { kind: "tooLong"; max: number };

/** A custom field's cell as `POST /farms/parse` reads it (apps/api/app/modules/farms/fields.py). */
export const readCustomValue = (
  raw: unknown,
  type: CustomUploadField["type"]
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
    return isTextNumber(raw)
      ? { kind: "value", value: (raw as string).trim() }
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
