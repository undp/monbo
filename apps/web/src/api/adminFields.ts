import type {
  AdminUploadFields,
  FieldCreate,
  FieldUpdate,
  UploadField,
} from "@/interfaces/UploadField";
import { request } from "./adminLayers";
import type { components } from "./schema";

// One report's upload fields (`/admin/reports/{id}/fields`). Every call is scoped to
// the token's country by the API; 404 for a report the country doesn't have.

const fieldsPath = (reportId: string) =>
  `/reports/${encodeURIComponent(reportId)}/fields`;

export const listAdminFields = (token: string, reportId: string) =>
  request<AdminUploadFields>(fieldsPath(reportId), { token });

/**
 * The API makes the key from the Spanish label, adds the field to the catalogue and
 * includes it in this report only; it returns the new field. 400 at the 10th custom
 * field plus one or a repeated label, 409 when the country's file can't be read or
 * is invalid.
 */
export const createAdminField = (
  token: string,
  reportId: string,
  input: FieldCreate
) =>
  request<UploadField>(fieldsPath(reportId), {
    token,
    method: "POST",
    body: input,
  });

/** 400 for a core field, a change of type or the EUDR minimum, 409 as for `createAdminField`. */
export const updateAdminField = (
  token: string,
  reportId: string,
  key: string,
  input: FieldUpdate
) =>
  request<UploadField>(`${fieldsPath(reportId)}/${encodeURIComponent(key)}`, {
    token,
    method: "PUT",
    body: input,
  });

/** Includes the field in this report or takes it out; 400 for the EUDR minimum. */
export const setAdminFieldEnabled = (
  token: string,
  reportId: string,
  key: string,
  enabled: boolean
) =>
  request<UploadField>(`${fieldsPath(reportId)}/${encodeURIComponent(key)}`, {
    token,
    method: "PATCH",
    body: { enabled } satisfies components["schemas"]["EnabledInput"],
  });

/** `order` lists every key of the catalogue once; 400 when it is stale. */
export const reorderAdminFields = (
  token: string,
  reportId: string,
  order: string[]
) =>
  request<AdminUploadFields>(fieldsPath(reportId), {
    token,
    method: "PUT",
    body: { order } satisfies components["schemas"]["FieldsOrderInput"],
  });

/**
 * Deletes a custom field from the country, every report included, and returns this
 * report's list. 400 for a core or built-in field, 404 for an unknown or already
 * deleted key, 409 as for `createAdminField`.
 */
export const deleteAdminField = (token: string, reportId: string, key: string) =>
  request<AdminUploadFields>(`${fieldsPath(reportId)}/${encodeURIComponent(key)}`, {
    token,
    method: "DELETE",
  });
