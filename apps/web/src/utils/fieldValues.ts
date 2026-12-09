import type { CustomUploadField } from "@/interfaces/UploadField";
import { formatReportDate } from "@/utils/dates";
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
