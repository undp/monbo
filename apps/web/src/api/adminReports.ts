import type {
  AdminReport,
  AdminReports,
  ReportCreate,
  ReportUpdate,
} from "@/interfaces/UploadReport";
import { request } from "./adminLayers";
import type { components } from "./schema";

// The session's country's report types (`/admin/reports`). Every call is scoped to
// the token's country by the API.

export const listAdminReports = (token: string) =>
  request<AdminReports>("/reports", { token });

/**
 * The API makes the id from the Spanish name and returns the new report. 400 at
 * the cap or for a name another report has, 409 when the country's reports file
 * can't be read.
 */
export const createAdminReport = (token: string, input: ReportCreate) =>
  request<AdminReport>("/reports", { token, method: "POST", body: input });

/** 400 for a name another report has, 404 for an unknown or deleted id. */
export const updateAdminReport = (
  token: string,
  id: string,
  input: ReportUpdate
) =>
  request<AdminReport>(`/reports/${encodeURIComponent(id)}`, {
    token,
    method: "PUT",
    body: input,
  });

/** Publishes or hides a report; 404 for an unknown or deleted id. */
export const setAdminReportEnabled = (
  token: string,
  id: string,
  enabled: boolean
) =>
  request<AdminReport>(`/reports/${encodeURIComponent(id)}`, {
    token,
    method: "PATCH",
    body: { enabled } satisfies components["schemas"]["EnabledInput"],
  });

/**
 * Deletes a report and returns the country's list. 400 for the EUDR report, 404
 * for an unknown or already deleted id.
 */
export const deleteAdminReport = (token: string, id: string) =>
  request<AdminReports>(`/reports/${encodeURIComponent(id)}`, {
    token,
    method: "DELETE",
  });
