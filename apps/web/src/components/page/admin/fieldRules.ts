import type { UploadField } from "@/interfaces/UploadField";

/** The i18n key of the reason a control is off-limits, or null when it is free. */
export interface FieldLocks {
  enabled: string | null;
  required: string | null;
  inReport: string | null;
  edit: string | null;
  delete: string | null;
  move: string | null;
}

export const FILE_LOCK = "admin:fields:locks:file";
const CORE_LOCK = "admin:fields:locks:core";
const ENABLE_FIRST_LOCK = "admin:fields:locks:enableFirst";
const DOCUMENTS_LOCK = "admin:fields:locks:documents";

export const fieldLocks = (field: UploadField, editable: boolean): FieldLocks => {
  if (!editable) {
    return {
      enabled: FILE_LOCK,
      required: FILE_LOCK,
      inReport: FILE_LOCK,
      edit: FILE_LOCK,
      delete: FILE_LOCK,
      move: FILE_LOCK,
    };
  }
  if (field.kind === "core") {
    return {
      enabled: CORE_LOCK,
      required: CORE_LOCK,
      inReport: CORE_LOCK,
      edit: CORE_LOCK,
      delete: null,
      move: null,
    };
  }
  const enableFirst = !field.enabled ? ENABLE_FIRST_LOCK : null;
  return {
    enabled: null,
    required: enableFirst,
    inReport: enableFirst,
    edit: field.id === "documents" ? DOCUMENTS_LOCK : null,
    delete: null,
    move: null,
  };
};

/** What the edit form offers for a field; the type is only shown, never changed. */
export interface EditableParts {
  label: boolean;
  example: boolean;
  type: boolean;
}

export const editableParts = (field: UploadField): EditableParts => {
  if (field.kind === "custom") return { label: true, example: true, type: true };
  if (field.kind === "builtin" && field.id !== "documents") {
    return { label: true, example: false, type: false };
  }
  return { label: false, example: false, type: false };
};

/** `ids` with the one at `index` moved by `delta` places; unchanged at the ends. */
export const moveField = (ids: string[], index: number, delta: number): string[] => {
  const target = index + delta;
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) {
    return [...ids];
  }
  const order = [...ids];
  [order[index], order[target]] = [order[target], order[index]];
  return order;
};
