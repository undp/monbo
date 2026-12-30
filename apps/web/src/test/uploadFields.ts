import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
import type { UploadReport } from "@/interfaces/UploadReport";

/** The API's default upload fields, as `GET /fields` answers for a country without its own. */
export const defaultUploadFields = defaultFields as UploadField[];

/** A report as `GET /reports` answers it; the built-in one unless `id` says otherwise. */
export const makeReport = (
  fields: UploadField[],
  overrides: Partial<UploadReport> = {}
): UploadReport => ({
  id: "eudr",
  builtin: true,
  name: { es: "EUDR", en: "EUDR" },
  description: { es: "", en: "" },
  fields,
  ...overrides,
});
