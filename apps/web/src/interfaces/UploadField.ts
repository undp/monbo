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
