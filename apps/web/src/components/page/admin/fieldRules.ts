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
const FIXED_NAME_LOCK = "admin:fields:locks:fixedName";
const START_DATE_FIRST_LOCK = "admin:fields:locks:startDateFirst";
const START_DATE_REQUIRED_LOCK = "admin:fields:locks:startDateRequired";
const END_DATE_REQUIRED_LOCK = "admin:fields:locks:endDateRequired";
const EUDR_MINIMUM_LOCK = "admin:fields:locks:eudrMinimum";
const END_NEEDS_START_LOCK = "admin:fields:add:endNeedsStart";
// Mirrors the API's EUDR_MINIMUM: the API refuses a write that relaxes it, this only
// shows the switches as locked.
const EUDR_MINIMUM_IDS = ["productionDate", "production", "cropType"];
const PRODUCTION_IDS = ["productionDate", "productionDateEnd", "production", "cropType"];

export const fieldLocks = (
  field: UploadField,
  editable: boolean,
  fields: readonly UploadField[],
  builtinReport: boolean
): FieldLocks => {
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
  if (builtinReport && EUDR_MINIMUM_IDS.includes(field.id)) {
    return {
      enabled: EUDR_MINIMUM_LOCK,
      required: EUDR_MINIMUM_LOCK,
      inReport: EUDR_MINIMUM_LOCK,
      edit: FIXED_NAME_LOCK,
      delete: null,
      move: null,
    };
  }
  const enableFirst = !field.enabled ? ENABLE_FIRST_LOCK : null;
  const startDateOff = fields.some((f) => f.id === "productionDate" && !f.enabled);
  const startOptional = fields.some((f) => f.id === "productionDate" && !f.required);
  const endRequired = fields.some((f) => f.id === "productionDateEnd" && f.required);
  let pairLock: string | null = null;
  if (field.id === "productionDateEnd" && !field.required && startOptional) {
    pairLock = START_DATE_REQUIRED_LOCK;
  } else if (field.id === "productionDate" && field.required && endRequired) {
    pairLock = END_DATE_REQUIRED_LOCK;
  }
  return {
    enabled: field.id === "productionDateEnd" && startDateOff ? START_DATE_FIRST_LOCK : null,
    required: enableFirst ?? pairLock,
    inReport: enableFirst,
    edit: PRODUCTION_IDS.includes(field.id) ? FIXED_NAME_LOCK : null,
    delete: null,
    move: null,
  };
};

/** Whether a field can be deleted: custom and suggested fields, except the EUDR minimum. */
export const canDelete = (field: UploadField, builtinReport: boolean): boolean => {
  const eudrMinimum = builtinReport && EUDR_MINIMUM_IDS.includes(field.id);
  return field.kind === "custom" || (field.kind === "builtin" && !eudrMinimum);
};

/** The reason the production end date can't be added yet, or null when it can. */
export const endDateAddLock = (fields: readonly UploadField[]): string | null => {
  const startActive = fields.some((f) => f.id === "productionDate" && f.enabled);
  return startActive ? null : END_NEEDS_START_LOCK;
};

/** What the edit form offers for a field; the type is only shown, never changed. */
export interface EditableParts {
  label: boolean;
  example: boolean;
  type: boolean;
}

export const editableParts = (field: UploadField): EditableParts => {
  if (field.kind === "custom") return { label: true, example: true, type: true };
  if (field.kind === "builtin" && (field.id === "region" || field.id === "association")) {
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
