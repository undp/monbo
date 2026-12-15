import { GET_FIELDS_URL } from "@/config/env";
import type { UploadField } from "@/interfaces/UploadField";

/** A country's upload fields, in the order its template lists them. */
export const getUploadFields = async (
  country: string
): Promise<UploadField[]> => {
  const params = new URLSearchParams({ country });
  const response = await fetch(`${GET_FIELDS_URL}?${params}`);
  if (!response.ok) {
    throw new Error("Error on get upload fields");
  }
  return response.json();
};
