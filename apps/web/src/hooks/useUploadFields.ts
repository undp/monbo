import { useContext } from "react";
import { DataContext } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";

/**
 * The chosen report type's upload fields (from `GET /reports`, the built-in report
 * when none is chosen). `fields` is null until they arrive and after a failed fetch;
 * `loading` is true while a country is selected and neither has happened.
 */
export function useUploadFields(): {
  fields: UploadField[] | null;
  loading: boolean;
  error: boolean;
} {
  const { uploadFields, uploadFieldsError, selectedCountry } =
    useContext(DataContext);
  return {
    fields: uploadFields,
    loading:
      selectedCountry !== null && uploadFields === null && !uploadFieldsError,
    error: uploadFieldsError,
  };
}
