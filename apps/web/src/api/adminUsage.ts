import { request, requestBlob } from "./adminLayers";
import type { components } from "./schema";

export type UsageReport = components["schemas"]["UsageReport"];
export type UsageBlock = components["schemas"]["UsageBlock"];

const usageQuery = (from: string, to: string, country: string | null) => {
  const params = new URLSearchParams({ from, to });
  if (country !== null) params.set("country", country);
  return params;
};

/** Usage for `[from, to]` (UTC days, included): every country, or only
 * `country` (an ISO code or "unknown") when given.
 * Throws an AdminApiError with status 503 when the API has no usage metrics. */
export const getAdminUsage = (
  token: string,
  from: string,
  to: string,
  country: string | null = null
) => request<UsageReport>(`/usage?${usageQuery(from, to, country)}`, { token });

/** The raw usage events of the range (and country) as a CSV file.
 * Throws an AdminApiError like `getAdminUsage`. */
export const downloadAdminUsageEvents = (
  token: string,
  from: string,
  to: string,
  country: string | null
) => requestBlob(`/usage/events?${usageQuery(from, to, country)}`, { token });
