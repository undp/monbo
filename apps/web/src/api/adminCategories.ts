import type {
  AdminCategories,
  AdminCategory,
  CategoryCreate,
  CategoryInput,
} from "@/interfaces/AdminLayer";
import { request } from "./adminLayers";
import type { components } from "./schema";

// The session's country's layer categories (`/admin/categories`). Every call is
// scoped to the token's country by the API.

export const listAdminCategories = (token: string) =>
  request<AdminCategories>("/categories", { token });

/**
 * The API makes the id from the Spanish name, adding `_2`, `_3`... when it is
 * taken. 409 when the country's categories file can't be read, 400 when layers
 * already pointing at that id don't fit the category.
 */
export const createAdminCategory = (token: string, input: CategoryCreate) =>
  request<AdminCategory>("/categories", { token, method: "POST", body: input });

export const updateAdminCategory = (
  token: string,
  id: string,
  input: CategoryInput
) =>
  request<AdminCategory>(`/categories/${encodeURIComponent(id)}`, {
    token,
    method: "PUT",
    body: input,
  });

/**
 * Deletes a category and returns the country's list. 400 for `deforestation` or
 * a rejected id, 404 for an unknown or already deleted one, 409 when the category
 * still has layers or the file can't be read.
 */
export const deleteAdminCategory = (token: string, id: string) =>
  request<AdminCategories>(`/categories/${encodeURIComponent(id)}`, {
    token,
    method: "DELETE",
  });

export const setAdminCategoryEnabled = (
  token: string,
  id: string,
  enabled: boolean
) =>
  request<AdminCategory>(`/categories/${encodeURIComponent(id)}`, {
    token,
    method: "PATCH",
    body: { enabled } satisfies components["schemas"]["EnabledInput"],
  });
