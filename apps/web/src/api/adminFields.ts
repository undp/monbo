import type {
  AdminUploadFields,
  FieldCreate,
  FieldUpdate,
  UploadField,
} from "@/interfaces/UploadField";
import { request } from "./adminLayers";
import type { components } from "./schema";

// The session's country's upload fields (`/admin/fields`). Every call is scoped to
// the token's country by the API.

export const listAdminFields = (token: string) =>
  request<AdminUploadFields>("/fields", { token });

/**
 * The API makes the key from the Spanish label and returns the new field. 400 at
 * the 10th custom field plus one or a repeated label, 409 when the country's file
 * can't be read or is invalid.
 */
export const createAdminField = (token: string, input: FieldCreate) =>
  request<UploadField>("/fields", { token, method: "POST", body: input });

/** 400 for a core field or a change of type, 409 as for `createAdminField`. */
export const updateAdminField = (token: string, key: string, input: FieldUpdate) =>
  request<UploadField>(`/fields/${encodeURIComponent(key)}`, {
    token,
    method: "PUT",
    body: input,
  });

export const setAdminFieldEnabled = (token: string, key: string, enabled: boolean) =>
  request<UploadField>(`/fields/${encodeURIComponent(key)}`, {
    token,
    method: "PATCH",
    body: { enabled } satisfies components["schemas"]["EnabledInput"],
  });

/** `order` lists every key of the country once; 400 when it is stale. */
export const reorderAdminFields = (token: string, order: string[]) =>
  request<AdminUploadFields>("/fields", {
    token,
    method: "PUT",
    body: { order } satisfies components["schemas"]["FieldsOrderInput"],
  });

/**
 * Deletes a custom field and returns the country's list. 400 for a core or
 * built-in field, 404 for an unknown or already deleted key, 409 as for
 * `createAdminField`.
 */
export const deleteAdminField = (token: string, key: string) =>
  request<AdminUploadFields>(`/fields/${encodeURIComponent(key)}`, {
    token,
    method: "DELETE",
  });
