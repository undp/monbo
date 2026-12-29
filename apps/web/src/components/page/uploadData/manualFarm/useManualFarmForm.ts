import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import { Drawing } from "@/utils/drawing";
import {
  FieldErrors,
  FieldName,
  ManualFarmValues,
  positiveNumberError,
  TextField,
  validateManualFarm,
} from "./ManualFarmModalForm";

/**
 * The manual farm modal's fields: their values, their errors (a field's clears as
 * it is edited) and the validation that builds the farm's row with the drawing.
 */
export const useManualFarmForm = (
  initial: ManualFarmValues,
  fields: readonly UploadField[] | null = null
) => {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState<ManualFarmValues>(initial);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [rowErrors, setRowErrors] = useState<string[]>([]);

  const setField = (field: TextField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => withoutError(current, field));
  };

  const setAttribute = (key: string, value: string) => {
    setValues((current) => ({
      ...current,
      attributes: { ...current.attributes, [key]: value },
    }));
    setFieldErrors((current) => withoutError(current, `attr.${key}`));
  };

  const setDocument = (index: number, key: "name" | "url", value: string) => {
    setValues((current) => ({
      ...current,
      documents: current.documents.map((document, i) =>
        i === index ? { ...document, [key]: value } : document
      ),
    }));
    setFieldErrors((current) =>
      withoutError(withoutError(current, `documentUrl.${index}`), "documents")
    );
  };

  const addDocument = () => {
    setValues((current) => ({
      ...current,
      documents: [...current.documents, { name: "", url: "" }],
    }));
    setFieldErrors((current) => withoutError(current, "documents"));
  };

  const removeDocument = (index: number) => {
    setValues((current) => ({
      ...current,
      documents: current.documents.filter((_, i) => i !== index),
    }));
    // The documents after it move up: their errors would point at the wrong one
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !key.startsWith("document"))
      )
    );
  };

  /** The farm's row, or null after showing why it can't be added. */
  const validate = (drawing: Drawing | null): FarmRow | null => {
    const result = validateManualFarm({
      values,
      drawing,
      t,
      language: i18n.language,
      fields,
    });
    setFieldErrors(result.fieldErrors);
    setRowErrors(result.rowErrors);
    return result.row;
  };

  /** Marks or clears only the area's error; true when the area is usable. */
  const validateArea = (): boolean => {
    const error = positiveNumberError(values.area, i18n.language);
    setFieldErrors((current) =>
      error ? { ...current, area: error } : withoutError(current, "area")
    );
    return !error;
  };

  return {
    values,
    fieldErrors,
    rowErrors,
    setField,
    setAttribute,
    setDocument,
    addDocument,
    removeDocument,
    validate,
    validateArea,
  };
};

export type ManualFarmForm = ReturnType<typeof useManualFarmForm>;

const withoutError = (errors: FieldErrors, field: FieldName): FieldErrors =>
  Object.fromEntries(
    Object.entries(errors).filter(([key]) => key !== field)
  ) as FieldErrors;
