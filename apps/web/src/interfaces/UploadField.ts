import type { components } from "@/api/schema";

// Generated from the API's OpenAPI (`pnpm contracts`); don't edit the shapes here.
// A country's upload field (`GET /fields`): a core, builtin or custom column.
export type CoreUploadField = components["schemas"]["CoreUploadField"];
export type BuiltinUploadField = components["schemas"]["BuiltinUploadField"];
export type CustomUploadField = components["schemas"]["CustomUploadField"];
export type UploadField =
  | CoreUploadField
  | BuiltinUploadField
  | CustomUploadField;

// The admin's view of the fields and the bodies of `/admin/fields`.
export type AdminUploadFields = components["schemas"]["AdminUploadFields"];
export type FieldCreate = components["schemas"]["FieldCreate"];
export type FieldUpdate = components["schemas"]["FieldUpdate"];
export type FieldsOrderInput = components["schemas"]["FieldsOrderInput"];
export type CustomFieldType = CustomUploadField["type"];

// The 400 `detail` of a label or cap refusal of `/admin/fields`.
export type FieldRefusal = components["schemas"]["FieldRefusal"];
