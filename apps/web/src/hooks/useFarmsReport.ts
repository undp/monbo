import { useContext } from "react";
import { DataContext } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";
import type { UploadReport } from "@/interfaces/UploadReport";

/**
 * The report the loaded farms were parsed with. No recorded id means the built-in
 * report (a parse without `report` is EUDR's); a report that is no longer listed
 * gives null, and `fields` null makes each reader fall back to the default.
 */
export function useFarmsReport(): {
  report: UploadReport | null;
  fields: UploadField[] | null;
} {
  const { uploadReports, farmsReportId } = useContext(DataContext);
  const report =
    (farmsReportId === null
      ? uploadReports?.find((candidate) => candidate.builtin)
      : uploadReports?.find((candidate) => candidate.id === farmsReportId)) ??
    null;
  return { report, fields: report?.fields ?? null };
}
