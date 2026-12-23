import { GET_REPORTS_URL } from "@/config/env";
import type { UploadReport } from "@/interfaces/UploadReport";

/** A country's reports, each with the fields its template lists in order. */
export const getUploadReports = async (
  country: string
): Promise<UploadReport[]> => {
  const params = new URLSearchParams({ country });
  const response = await fetch(`${GET_REPORTS_URL}?${params}`);
  if (!response.ok) {
    throw new Error("Error on get upload reports");
  }
  return response.json();
};
