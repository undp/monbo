import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";

/** The API's default upload fields, as `GET /fields` answers for a country without its own. */
export const defaultUploadFields = defaultFields as UploadField[];
